import { ConflictException, Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDeviceDto } from './dto/create-device.dto';
import { UpdateDeviceDto, ConditionUpdateDto } from './dto/update-device.dto';
import { assertAreaAccess, locationToAreaCode, areaPrefixes } from './area.guard';

@Injectable()
export class DevicesService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateDeviceDto, user?: { role: string; allowedAreas?: string[] }) {
    if (user && user.role !== 'ADMIN') {
      assertAreaAccess(user, dto.location);
    }
    return this.prisma.device.create({
      data: {
        aliasRaw: dto.aliasRaw,
        aliasNormalized: dto.aliasNormalized ?? dto.aliasRaw.trim().replace(/\s+/g, ' '),
        location: dto.location,
        radioType: dto.radioType,
        serialNumber: dto.serialNumber,
        subscribeNumber: dto.subscribeNumber,
        gsmNumber: dto.gsmNumber ?? null,
        imei1: dto.imei1 ?? null,
        imei2: dto.imei2 ?? null,
      },
    });
  }

  findAll(user: { role: string; allowedAreas?: string[] }, search?: string) {
    const where: any = {};
    if (user.role !== 'ADMIN') {
      if (!user.allowedAreas?.length) {
        return Promise.resolve([]);
      }
      const locs = user.allowedAreas.map(c => c.charAt(0) + c.slice(1).toLowerCase());
      const prefixFilters = user.allowedAreas.flatMap(code => areaPrefixes(code).map(p => ({ aliasRaw: { contains: p, mode: 'insensitive' as const } })));
      where.OR = [
        { location: { in: locs, mode: 'insensitive' } },
        ...prefixFilters,
      ];
    }
    if (search) {
      where.AND = [
        ...(where.AND || []),
        { OR: [
          { aliasRaw: { contains: search, mode: 'insensitive' } },
          { subscribeNumber: { contains: search, mode: 'insensitive' } },
          { serialNumber: { contains: search, mode: 'insensitive' } },
          { gsmNumber: { contains: search, mode: 'insensitive' } },
          { location: { contains: search, mode: 'insensitive' } },
        ]},
      ];
    }
    return this.prisma.device.findMany({ where, orderBy: { createdAt: 'asc' } });
  }

  findOne(id: string, user: { role: string; allowedAreas?: string[] }) {
    return this.prisma.device.findUnique({ where: { id } }).then(d => {
      if (!d) throw new NotFoundException('Device not found');
      assertAreaAccess(user, d.location);
      return d;
    });
  }

  async update(id: string, dto: UpdateDeviceDto, user: { userId: string; role: string; allowedAreas?: string[] }) {
    const device = await this.prisma.device.findUnique({ where: { id } });
    if (!device) throw new NotFoundException('Device not found');
    assertAreaAccess(user, device.location);
    if (dto.location) assertAreaAccess(user, dto.location);

    const data: any = {};
    if (dto.aliasRaw !== undefined) {
      data.aliasRaw = dto.aliasRaw;
      data.aliasNormalized = dto.aliasRaw.trim().replace(/\s+/g, ' ');
    }
    if (dto.location !== undefined) data.location = dto.location;
    if (dto.radioType !== undefined) data.radioType = dto.radioType;
    if (dto.serialNumber !== undefined) data.serialNumber = dto.serialNumber;
    if (dto.subscribeNumber !== undefined) data.subscribeNumber = dto.subscribeNumber;
    if (dto.gsmNumber !== undefined) data.gsmNumber = dto.gsmNumber;
    if (dto.imei1 !== undefined) data.imei1 = dto.imei1;
    if (dto.imei2 !== undefined) data.imei2 = dto.imei2;
    if (dto.maintenanceNotes !== undefined) data.maintenanceNotes = dto.maintenanceNotes;

    return this.prisma.device.update({ where: { id }, data });
  }

  async updateCondition(id: string, dto: ConditionUpdateDto, user: { userId: string; role: string; allowedAreas?: string[] }) {
    const device = await this.prisma.device.findUnique({ where: { id } });
    if (!device) throw new NotFoundException('Device not found');
    assertAreaAccess(user, device.location);

    const newCondition = dto.condition as any;
    return this.prisma.$transaction(async (tx) => {
      await tx.deviceConditionHistory.create({
        data: {
          deviceId: id,
          previousCondition: device.condition,
          newCondition,
          note: dto.note ?? null,
          changedBy: user.userId,
        },
      });
      return tx.device.update({
        where: { id },
        data: {
          condition: newCondition,
          maintenanceNotes: dto.note ?? device.maintenanceNotes,
          lastConditionUpdatedAt: new Date(),
          lastConditionUpdatedBy: user.userId,
        },
      });
    });
  }

  async getConditionHistory(id: string, user: { role: string; allowedAreas?: string[] }) {
    const device = await this.prisma.device.findUnique({ where: { id } });
    if (!device) throw new NotFoundException('Device not found');
    assertAreaAccess(user, device.location);
    return this.prisma.deviceConditionHistory.findMany({
      where: { deviceId: id },
      orderBy: { changedAt: 'desc' },
    });
  }

  /**
   * Delete a device, refusing when anything still depends on it.
   *
   * Two dependencies are checked inside one interactive transaction:
   *
   *  1. `DeviceConditionHistory` — the audit trail for every condition change
   *     (who moved the device to BAIK / MAINTENANCE / SEDANG_DIPERBAIKI, when,
   *     and why). The database now enforces this with `ON DELETE RESTRICT`.
   *  2. `ReportDevice` — report snapshots are immutable (AGENTS §7): a
   *     historical report must stay reproducible, so a device that a report
   *     snapshotted cannot be removed. The `ReportDevice.device` FK is
   *     `ON DELETE RESTRICT`, so without this pre-check the delete fails with a
   *     raw Prisma foreign-key error that `SafeHttpFilter` can only report as an
   *     opaque 500.
   *
   * Both checks run INSIDE the transaction so they are fail-safe under
   * concurrency: the row lock taken by `device.delete` serialises two
   * simultaneous deletes of the same device, and rows committed by a concurrent
   * `updateCondition` / snapshot are already visible to the transaction that is
   * about to delete. Worst case is that one of the racing deletes hits the
   * database-level RESTRICT and surfaces as P2003/P2014 — never a silent
   * cascade.
   */
  async remove(id: string, user: { role: string; allowedAreas?: string[] }) {
    const device = await this.prisma.device.findUnique({ where: { id } });
    if (!device) throw new NotFoundException('Device not found');
    assertAreaAccess(user, device.location);

    return this.prisma.$transaction(async (tx) => {
      const historyCount = await tx.deviceConditionHistory.count({ where: { deviceId: id } });
      if (historyCount > 0) {
        throw new ConflictException({
          code: 'DEVICE_HAS_CONDITION_HISTORY',
          message: `Device ${device.aliasRaw} cannot be deleted: it has ${historyCount} condition history ${historyCount === 1 ? 'entry' : 'entries'}. The condition history is an audit trail and must be preserved.`,
        });
      }
      const snapshotCount = await tx.reportDevice.count({ where: { deviceId: id } });
      if (snapshotCount > 0) {
        throw new ConflictException({
          code: 'DEVICE_IN_USE_BY_REPORT',
          message: `Device ${device.aliasRaw} cannot be deleted: it is referenced by ${snapshotCount} report ${snapshotCount === 1 ? 'snapshot' : 'snapshots'}. Report snapshots are immutable and must stay reproducible.`,
        });
      }
      return tx.device.delete({ where: { id } });
    });
  }
}

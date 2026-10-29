import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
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

  remove(id: string, user: { role: string; allowedAreas?: string[] }) {
    return this.prisma.device.findUnique({ where: { id } }).then(d => {
      if (!d) throw new NotFoundException('Device not found');
      assertAreaAccess(user, d.location);
      return this.prisma.device.delete({ where: { id } });
    });
  }
}

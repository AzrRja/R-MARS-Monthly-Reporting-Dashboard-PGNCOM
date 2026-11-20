import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReportDto, UpdateReportDto } from './dto/create-report.dto';
import { AuditService } from '../audit/audit.service';
import { AuthActor } from '../audit/audit-actions';
import { resolveActiveTemplate } from '../report-generator/template-registry';
import { REPORT_TITLE } from './report.constants';
import { areaPrefixes, aliasMatchesAreaPrefix } from '../devices/area.guard';
import type { DeviceCondition, Prisma } from '@prisma/client';

/** One `report_devices` row produced by a snapshot. */
type SnapshotRow = Prisma.ReportDeviceCreateManyInput;

/** Structural subset of the `Device` master row consumed by a report snapshot. */
type SnapshotDeviceSource = {
  id: string;
  aliasRaw: string;
  aliasNormalized: string | null;
  location: string;
  radioType: string;
  serialNumber: string;
  subscribeNumber: string;
  gsmNumber: string | null;
  imei1: string | null;
  imei2: string | null;
  condition: DeviceCondition;
  maintenanceNotes: string | null;
};

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService, private readonly audit?: AuditService) {}

  private async recordAudit(action: 'REPORT_ARCHIVED', entityId: string, metadata: Record<string, unknown>, actor?: AuthActor, reqMeta?: { ipAddress?: string; userAgent?: string }) {
    if (!actor) return;
    await this.audit?.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action,
      entityType: 'Report',
      entityId,
      metadata,
      ipAddress: reqMeta?.ipAddress,
      userAgent: reqMeta?.userAgent,
    });
  }

  async create(dto: CreateReportDto) {
    const start = new Date(dto.periodStart);
    const end = new Date(dto.periodEnd);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) throw new BadRequestException('periodStart/periodEnd must be ISO date');
    if (start >= end) throw new BadRequestException('periodStart must be < periodEnd');
    // Canonical contract number: 061200.PK/HK.02/OMM/2024 — i.e.
    // seg1 "." rest, where rest is slash-joined with no empty segments and
    // seg1 itself contains no dot/slash. Only accidental whitespace around
    // separators is removed; inner characters preserved verbatim.
    let contractNumber: string | null = null;
    if (dto.contractNumber != null && dto.contractNumber !== '') {
      const compact = String(dto.contractNumber).trim().replace(/\s*([./])\s*/g, '$1');
      const dotIdx = compact.indexOf('.');
      const head = dotIdx === -1 ? '' : compact.slice(0, dotIdx);
      const rest = dotIdx === -1 ? '' : compact.slice(dotIdx + 1);
      const tail = rest.split('/');
      if (!head || /[/.]/.test(head) || tail.length < 2 || tail.some(p => p.length === 0)) {
        throw new BadRequestException({ code: 'INVALID_CONTRACT_NUMBER', message: 'contractNumber must look like seg1.seg2/seg3/seg4 with no empty segments' });
      }
      contractNumber = `${head}.${tail.join('/')}`;
    }
    // Server-side template identity: any client-supplied templateVersion is
    // ignored and replaced by the active template registry value.
    let templateVersion: string;
    try {
      templateVersion = resolveActiveTemplate().templateHash;
    } catch {
      throw new BadRequestException({ code: 'TEMPLATE_UNAVAILABLE', message: 'Active report template is unavailable' });
    }
    const areaRec = await this.prisma.area.findFirst({ where: { code: dto.area, isActive: true } });
    if (!areaRec) throw new BadRequestException({ code: 'INVALID_AREA', message: 'area must be a valid active area code (see GET /areas)' });
    const dup = await this.prisma.report.findFirst({ where: { area: areaRec.code, periodStart: start, periodEnd: end }, select: { id: true } });
    if (dup) throw new ConflictException({ code: 'REPORT_PERIOD_DUPLICATE', message: 'A report for this area and period already exists' });
    return this.prisma.report.create({
      data: {
        title: REPORT_TITLE,
        region: dto.region,
        area: areaRec.code,
        periodStart: start,
        periodEnd: end,
        contractNumber,
        templateVersion,
      },
    });
  }

  findAll(user?: { role: string; allowedAreas?: string[] }) {
    const where: any = {};
    if (user && user.role !== 'ADMIN') {
      if (!user.allowedAreas?.length) return Promise.resolve([]);
      where.area = { in: user.allowedAreas, mode: 'insensitive' };
    }
    return this.prisma.report.findMany({ where, orderBy: { createdAt: 'desc' }, include: { reportFiles: true } });
  }

  async findOne(id: string, user?: { role: string; allowedAreas?: string[] }) {
    const report = await this.prisma.report.findUnique({ where: { id }, include: { reportDevices: true, permitAttachments: true, reportFiles: true } });
    if (!report) return null;
    if (user && user.role !== 'ADMIN') {
      if (!user.allowedAreas?.length || !user.allowedAreas.some(a => a.toUpperCase() === String(report.area || '').toUpperCase())) {
        return null;
      }
    }
    return report;
  }

  async update(id: string, dto: UpdateReportDto, actor?: AuthActor, reqMeta?: { ipAddress?: string; userAgent?: string }) {
    const before = await this.prisma.report.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Report not found');

    const data: Record<string, unknown> = {};
    if (dto.status !== undefined) data.status = dto.status as never;
    if (dto.generatedAt !== undefined) data.generatedAt = dto.generatedAt ? new Date(dto.generatedAt) : null;
    if (dto.title !== undefined) data.title = dto.title?.trim() || REPORT_TITLE;

    let start = before.periodStart;
    let end = before.periodEnd;
    let periodChanged = false;

    if (dto.periodStart !== undefined) {
      start = new Date(dto.periodStart);
      if (isNaN(start.getTime())) throw new BadRequestException('periodStart must be ISO date');
      data.periodStart = start;
      periodChanged = true;
    }
    if (dto.periodEnd !== undefined) {
      end = new Date(dto.periodEnd);
      if (isNaN(end.getTime())) throw new BadRequestException('periodEnd must be ISO date');
      data.periodEnd = end;
      periodChanged = true;
    }
    if (periodChanged && start >= end) {
      throw new BadRequestException('periodStart must be < periodEnd');
    }

    let areaCode = before.area;
    if (dto.area !== undefined && dto.area !== before.area) {
      const areaRec = await this.prisma.area.findFirst({ where: { code: dto.area, isActive: true } });
      if (!areaRec) throw new BadRequestException({ code: 'INVALID_AREA', message: 'area must be a valid active area code (see GET /areas)' });
      data.area = areaRec.code;
      areaCode = areaRec.code;
    }

    if (periodChanged || (dto.area !== undefined && dto.area !== before.area)) {
      const dup = await this.prisma.report.findFirst({
        where: {
          id: { not: id },
          area: areaCode,
          periodStart: start,
          periodEnd: end,
        },
        select: { id: true },
      });
      if (dup) throw new ConflictException({ code: 'REPORT_PERIOD_DUPLICATE', message: 'A report for this area and period already exists' });
    }

    if (dto.contractNumber !== undefined) {
      if (dto.contractNumber != null && dto.contractNumber !== '') {
        const compact = String(dto.contractNumber).trim().replace(/\s*([./])\s*/g, '$1');
        const dotIdx = compact.indexOf('.');
        const head = dotIdx === -1 ? '' : compact.slice(0, dotIdx);
        const rest = dotIdx === -1 ? '' : compact.slice(dotIdx + 1);
        const tail = rest.split('/');
        if (!head || /[/.]/.test(head) || tail.length < 2 || tail.some(p => p.length === 0)) {
          throw new BadRequestException({ code: 'INVALID_CONTRACT_NUMBER', message: 'contractNumber must look like seg1.seg2/seg3/seg4 with no empty segments' });
        }
        data.contractNumber = `${head}.${tail.join('/')}`;
      } else {
        data.contractNumber = null;
      }
    }

    const updated = await this.prisma.report.update({ where: { id }, data });
    if (dto.status === 'ARCHIVED') {
      await this.recordAudit('REPORT_ARCHIVED', id, { beforeStatus: (before as any)?.status ?? null, afterStatus: (updated as any).status, result: 'ARCHIVED' }, actor, reqMeta);
    }
    return updated;
  }

  async remove(id: string) {
    const report = await this.prisma.report.findUnique({ where: { id } });
    if (!report) throw new NotFoundException('Report not found');
    return this.prisma.report.delete({ where: { id } });
  }

  async snapshotReport(reportId: string, user: { role: string; allowedAreas?: string[] }) {
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw new BadRequestException('report not found');

    if (user.role !== 'ADMIN' && user.role !== 'PIC') {
      throw new ForbiddenException('No access to this report');
    }

    if (user.role === 'PIC') {
      const allowed = (user.allowedAreas ?? []).map(a => a.toUpperCase());
      const reportArea = String(report.area || '').toUpperCase();
      if (!reportArea || allowed.length === 0 || !allowed.includes(reportArea)) {
        throw new ForbiddenException('No access to this report');
      }
    }

    return this._executeSnapshot(reportId);
  }

  async snapshotReportInternal(reportId: string) {
    return this._executeSnapshot(reportId);
  }

  /** Device-master fields a snapshot copies (structural subset of `Device`). */
  private snapshotRowsFor(reportId: string, devices: SnapshotDeviceSource[]): SnapshotRow[] {
    return devices.map(d => ({
      reportId,
      deviceId: d.id,
      aliasRaw: d.aliasRaw,
      aliasNormalized: d.aliasNormalized,
      serialNumberRaw: d.serialNumber,
      subscribeNumberRaw: d.subscribeNumber,
      gsmNumberRaw: d.gsmNumber,
      imei1Raw: d.imei1,
      imei2Raw: d.imei2,
      locationRaw: d.location,
      radioTypeRaw: d.radioType,
      groupingChannelRaw: null as string | null,
      conditionSnapshot: d.condition,
      maintenanceNotesSnapshot: d.maintenanceNotes,
    }));
  }

  /**
   * Validate a proposed snapshot BEFORE any destructive statement runs.
   *
   * A snapshot is a full replacement: the version bump, the deletion of the
   * previous `report_devices` rows (and their cascaded section data) and the
   * insertion of the new rows must all succeed or none of them may. Validating
   * here turns a mid-transaction failure — which would roll back but still
   * surface as a 500 — into a clean 400 that leaves the previous report data
   * untouched.
   *
   * This runs INSIDE the interactive transaction, against exactly the rows that
   * are about to be inserted, so there is no window in which the device master
   * can change between validation and the destructive statements.
   *
   * Checks, in order:
   *  1. every NOT NULL snapshot column is a non-null string (Prisma would
   *     reject the batch with a raw P2011/P2013 otherwise),
   *  2. no device appears twice (the `@@unique([reportId, deviceId])` index
   *     would reject the whole batch with P2002).
   *
   * Duplicates are never silently skipped: dropping one would silently shrink
   * the snapshot and produce a report that disagrees with the master list.
   */
  private validateSnapshotRows(rows: SnapshotRow[]): void {
    const REQUIRED: (keyof SnapshotRow)[] = [
      'reportId', 'deviceId', 'aliasRaw', 'serialNumberRaw',
      'subscribeNumberRaw', 'locationRaw', 'radioTypeRaw',
    ];
    for (const row of rows) {
      for (const field of REQUIRED) {
        const value = row[field];
        if (typeof value !== 'string' || value.length === 0) {
          throw new BadRequestException({
            code: 'SNAPSHOT_INVALID_ROW',
            message: `Device snapshot row is missing required field "${String(field)}" — snapshot aborted, previous report data left intact`,
          });
        }
      }
    }
    const seen = new Set<string>();
    for (const row of rows) {
      const deviceId = row.deviceId as string;
      if (seen.has(deviceId)) {
        throw new BadRequestException({
          code: 'SNAPSHOT_DUPLICATE_DEVICE',
          message: `Device ${deviceId} appears more than once in the ${rows.length}-device snapshot — snapshot aborted, previous report data left intact`,
        });
      }
      seen.add(deviceId);
    }
  }

  private async _executeSnapshot(reportId: string) {
    // Cheap pre-check so a missing report never opens a transaction.
    const exists = await this.prisma.report.findUnique({ where: { id: reportId }, select: { id: true } });
    if (!exists) throw new BadRequestException('report not found');

    // One interactive transaction covering EVERY statement the replacement
    // depends on: the device-master read, the report row that drives area
    // filtering, row construction, validation, the version bump, both deletes
    // and the insert.
    //
    // Reading the device master outside the transaction (as this method used
    // to) left a TOCTOU window: a concurrent device write could land between
    // validation and the destructive statements, so the rows actually inserted
    // were not the rows that had been validated. Re-reading inside `tx` makes
    // the read and the write observe the same snapshot, and Prisma's isolation
    // guarantees the transaction sees a consistent view for its duration.
    return this.prisma.$transaction(async (tx) => {
      const report = await tx.report.findUnique({ where: { id: reportId } });
      if (!report) throw new BadRequestException('report not found');

      const devices = await tx.device.findMany();
      const prefixes = areaPrefixes(String(report.area || '').toUpperCase());
      const filtered = prefixes.length > 0
        ? devices.filter(d => aliasMatchesAreaPrefix(d.aliasRaw, prefixes))
        : devices.filter(d => d.location.trim().toLowerCase() === String(report.area || '').trim().toLowerCase());

      const rows = this.snapshotRowsFor(reportId, filtered);
      // Validate inside the transaction, against exactly the rows that are
      // about to be inserted: a rejected batch must not take the previous
      // snapshot (or its cascaded section data) down with it.
      this.validateSnapshotRows(rows);

      await tx.report.update({
        where: { id: reportId },
        data: { reportVersion: { increment: 1 } },
      });
      await tx.reportDevice.deleteMany({ where: { reportId } });
      await tx.reportFile.deleteMany({ where: { reportId } });
      if (rows.length) await tx.reportDevice.createMany({ data: rows });
      return tx.reportDevice.findMany({ where: { reportId } });
    });
  }
}

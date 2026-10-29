import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReportDto, UpdateReportDto } from './dto/create-report.dto';
import { AuditService } from '../audit/audit.service';
import { AuthActor } from '../audit/audit-actions';
import { resolveActiveTemplate } from '../report-generator/template-registry';
import { REPORT_TITLE } from './report.constants';
import { areaPrefixes, aliasMatchesAreaPrefix } from '../devices/area.guard';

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
    return this.prisma.report.findMany({ where, orderBy: { createdAt: 'desc' } });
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
    const data: Record<string, unknown> = {};
    if (dto.status !== undefined) data.status = dto.status as never;
    if (dto.generatedAt !== undefined) data.generatedAt = dto.generatedAt ? new Date(dto.generatedAt) : null;
    const before = await this.prisma.report.findUnique({ where: { id } });
    const updated = await this.prisma.report.update({ where: { id }, data });
    if (dto.status === 'ARCHIVED') {
      await this.recordAudit('REPORT_ARCHIVED', id, { beforeStatus: (before as any)?.status ?? null, afterStatus: (updated as any).status, result: 'ARCHIVED' }, actor, reqMeta);
    }
    return updated;
  }

  remove(id: string) {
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

  private async _executeSnapshot(reportId: string) {
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw new BadRequestException('report not found');

    const devices = await this.prisma.device.findMany();
    const prefixes = areaPrefixes(String(report.area || '').toUpperCase());
    const filtered = prefixes.length > 0
      ? devices.filter(d => aliasMatchesAreaPrefix(d.aliasRaw, prefixes))
      : devices.filter(d => d.location.trim().toLowerCase() === String(report.area || '').trim().toLowerCase());
    const rows = filtered.map(d => ({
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
    await this.prisma.$transaction([
      this.prisma.report.update({
        where: { id: reportId },
        data: { reportVersion: { increment: 1 } },
      }),
      this.prisma.reportDevice.deleteMany({ where: { reportId } }),
      this.prisma.reportFile.deleteMany({ where: { reportId } }),
    ]);
    if (rows.length) await this.prisma.reportDevice.createMany({ data: rows });
    return this.prisma.reportDevice.findMany({ where: { reportId } });
  }
}

import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReportDto, UpdateReportDto } from './dto/create-report.dto';
import { AuditService } from '../audit/audit.service';
import { AuthActor } from '../audit/audit-actions';
import { resolveActiveTemplate } from '../report-generator/template-registry';
import { REPORT_TITLE } from './report.constants';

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

  findAll() {
    return this.prisma.report.findMany({ orderBy: { createdAt: 'desc' } });
  }

  findOne(id: string) {
    return this.prisma.report.findUnique({ where: { id }, include: { reportDevices: true, permitAttachments: true, reportFiles: true } });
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

  // T.7 §13: snapshot is scoped to the report's own area — devices of other
  // areas must never leak into this report. Prefix map derived from master
  // device aliases: LAMPUNG->LAMP_, MEDAN->MDN_, BATAM->BTM_, DUMAI->DUM_,
  // PALEMBANG->PLM_. Fallback: case-insensitive location match.
  private static readonly AREA_PREFIX: Record<string, string> = {
    LAMPUNG: 'LAMP_',
    MEDAN: 'MDN_',
    BATAM: 'BTM_',
    DUMAI: 'DUM_',
    PALEMBANG: 'PLM_',
  };

  async snapshotReport(reportId: string) {
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw new BadRequestException('report not found');
    const devices = await this.prisma.device.findMany();
    const prefix = ReportsService.AREA_PREFIX[String(report.area || '').toUpperCase()];
    const filtered = prefix
      ? devices.filter(d => d.aliasRaw.includes(prefix))
      : devices.filter(d => d.location.toLowerCase() === String(report.area || '').toLowerCase());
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

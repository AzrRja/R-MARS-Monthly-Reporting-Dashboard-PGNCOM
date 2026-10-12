import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthActor } from '../audit/audit-actions';
import { detectImageKind, imageDimensions, EVIDENCE_MAX_BYTES, EVIDENCE_MIME_ALLOW } from './evidence.util';

type Meta = { ipAddress?: string; userAgent?: string };

function ensureReportScope(reportDevice: { reportId: string } | null, reportId: string) {
  if (!reportDevice || reportDevice.reportId !== reportId) {
    throw new ForbiddenException({ code: 'REPORT_SCOPE_MISMATCH', message: 'reportDevice does not belong to this report' });
  }
}

function isDateString(v: string | null | undefined): boolean {
  if (v == null || v === '') return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !isNaN(d.getTime());
}

function toDisplay(v: string | null | undefined): string | null {
  if (v == null || v === '') return null;
  const [y, m, d] = v.split('-');
  return `${d}/${m}/${y}`;
}

// T.7 A: canonical duration is TOTAL SECONDS (integer >= 0).
// Accept HH:MM:SS string or total seconds number. Store both rawDuration (legacy) and durationSeconds.
// rawDuration is kept for legacy display compatibility; durationSeconds is authoritative for sums.
function parseHMS(v: string | null | undefined): number | null {
  if (!v) return null;
  const m = v.match(/^(\d+):([0-5]\d):([0-5]\d)$/);
  if (!m) return null;
  const h = Number(m[1]), mm = Number(m[2]), ss = Number(m[3]);
  return h * 3600 + mm * 60 + ss;
}

function normalizeSeconds(v: string | number | null | undefined): number | null {
  if (v == null || v === '') return null;
  if (typeof v === 'number') {
    if (!Number.isInteger(v) || v < 0) return undefined as unknown as null;
    return v;
  }
  if (typeof v !== 'string') return undefined as unknown as null;
  if (!/^\d+$/.test(v.trim())) return undefined as unknown as null;
  const n = Number(v.trim());
  if (!Number.isSafeInteger(n) || n < 0) return undefined as unknown as null;
  return n;
}

// T.7 §8: numeric MEASURE fields accept digits with optional decimals only.
// Comparators travel in their own SELECT fields, never inside values.
function isNumericValue(v: string | null | undefined): boolean {
  if (v == null || v === '') return true;
  return /^(\d+(\.\d+)?|\.\d+)$/.test(v.trim());
}

function isComparator(v: string | null | undefined): boolean {
  if (v == null || v === '') return true;
  return v === '<' || v === '>';
}

function isQuotaFlag(v: string | null | undefined): boolean {
  if (v == null || v === '') return true;
  return v === '<' || v === '>' || v === 'O' || v === 'N';
}

function isHttpUrl(v: string | null | undefined): boolean {
  if (v == null || v === '') return true;
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

const INSPECTION_PARAMS = ['OS', 'APP', 'CAMERA', 'LCD', 'NETWORK', 'CHARGE', 'MODULATION'] as const;

@Injectable()
export class ReportDataService {
  constructor(private readonly prisma: PrismaService, private readonly audit?: AuditService) {}

  private async record(section: string, reportId: string, actor?: AuthActor, meta?: Meta, extra?: Record<string, unknown>) {
    if (!actor) return;
    await this.audit?.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: 'REPORT_SECTION_UPDATED',
      entityType: 'Report',
      entityId: reportId,
      metadata: { section, ...extra },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });
  }

  private async reportDevice(reportId: string, reportDeviceId: string) {
    const rd = await this.prisma.reportDevice.findUnique({ where: { id: reportDeviceId } });
    ensureReportScope(rd, reportId);
    return rd;
  }

  async upsertSchedule(reportId: string, reportDeviceId: string, dto: { plannedCurrent?: string | null; realizedCurrent?: string | null; description?: string | null; plannedNext?: string | null }, actor?: AuthActor, meta?: Meta) {
    await this.reportDevice(reportId, reportDeviceId);
    for (const [k, v] of Object.entries({ plannedCurrent: dto.plannedCurrent, realizedCurrent: dto.realizedCurrent, plannedNext: dto.plannedNext })) {
      if (!isDateString(v ?? null)) throw new BadRequestException({ code: 'INVALID_DATE', message: `${k} must be YYYY-MM-DD or empty` });
    }
    if (dto.description != null && dto.description.length > 4000) throw new BadRequestException({ code: 'DESCRIPTION_TOO_LONG', message: 'description max 4000 chars' });
    const row = await this.prisma.preventiveScheduleEntry.upsert({
      where: { reportId_reportDeviceId: { reportId, reportDeviceId } },
      create: { reportId, reportDeviceId, plannedCurrent: dto.plannedCurrent ?? null, realizedCurrent: dto.realizedCurrent ?? null, description: dto.description ?? null, plannedNext: dto.plannedNext ?? null },
      update: { plannedCurrent: dto.plannedCurrent ?? null, realizedCurrent: dto.realizedCurrent ?? null, description: dto.description ?? null, plannedNext: dto.plannedNext ?? null },
    });
    await this.record('2.1', reportId, actor, meta, { reportDeviceId });
    return { ...row, plannedCurrentDisplay: toDisplay(row.plannedCurrent), realizedCurrentDisplay: toDisplay(row.realizedCurrent), plannedNextDisplay: toDisplay(row.plannedNext) };
  }

  async upsertCallDuration(reportId: string, reportDeviceId: string, dto: { duration?: string | null; durationSeconds?: string | number | null; rawDuration?: string | null; durationMinutes?: string | number | null; note?: string | null }, actor?: AuthActor, meta?: Meta) {
    await this.reportDevice(reportId, reportDeviceId);
    // T.7 A: duration (HH:MM:SS) is the primary input; durationSeconds is canonical total seconds.
    // Validate BOTH independently so invalid values are rejected even when the other is present.
    const rawHms = dto.duration !== undefined ? dto.duration : (dto.rawDuration !== undefined ? dto.rawDuration : null);
    const hmsProvided = rawHms != null && rawHms !== '';
    let hmsSeconds: number | null = null;
    if (hmsProvided) {
      hmsSeconds = parseHMS(rawHms);
      if (hmsSeconds === null) throw new BadRequestException({ code: 'INVALID_DURATION', message: 'duration must be HH:MM:SS' });
    }
    const rawSecondsIn = (dto as any).durationSeconds;
    const secondsProvided = rawSecondsIn !== undefined && rawSecondsIn !== null && rawSecondsIn !== '';
    const seconds = normalizeSeconds(rawSecondsIn ?? null);
    if (secondsProvided && seconds === undefined) throw new BadRequestException({ code: 'INVALID_DURATION_SECONDS', message: 'durationSeconds must be whole seconds >= 0' });

    // Handle legacy durationMinutes if provided and canonical seconds not yet supplied
    let legacySecsFromMin: number | null = null;
    if (dto.durationMinutes !== undefined && dto.durationMinutes !== null && dto.durationMinutes !== '') {
      const minNorm = normalizeSeconds(dto.durationMinutes);
      if (minNorm === undefined) throw new BadRequestException({ code: 'INVALID_DURATION_MINUTES', message: 'durationMinutes must be whole minutes >= 0' });
      if (minNorm !== null) legacySecsFromMin = minNorm * 60;
    }

    // durationSeconds wins; else derive from HH:MM:SS; else derive from legacy durationMinutes; else null (clear).
    const canonicalSeconds = seconds ?? hmsSeconds ?? legacySecsFromMin ?? null;
    const row = await this.prisma.callDurationEntry.upsert({
      where: { reportId_reportDeviceId: { reportId, reportDeviceId } },
      create: { reportId, reportDeviceId, rawDuration: hmsProvided ? rawHms : null, durationMinutes: canonicalSeconds != null ? Math.floor(canonicalSeconds / 60) : null, durationSeconds: canonicalSeconds, note: dto.note ?? null } as any,
      update: { rawDuration: hmsProvided ? rawHms : null, durationMinutes: canonicalSeconds != null ? Math.floor(canonicalSeconds / 60) : null, durationSeconds: canonicalSeconds, note: dto.note ?? null } as any,
    });
    await this.record('2.2', reportId, actor, meta, { reportDeviceId });
    return row;
  }

  async upsertDeviceManagement(reportId: string, reportDeviceId: string, dto: Record<string, string | null | undefined>, actor?: AuthActor, meta?: Meta) {
    await this.reportDevice(reportId, reportDeviceId);
    if (!isDateString((dto.lastCheckedRaw as string) ?? null)) throw new BadRequestException({ code: 'INVALID_DATE', message: 'lastCheckedRaw must be YYYY-MM-DD or empty' });
    const fields = ['lastCheckedRaw', 'batteryLevelRaw', 'wifiCurrentRaw', 'wifiPrevRaw', 'wifiComparisonRaw', 'gsmCurrentRaw', 'gsmPrevRaw', 'gsmComparisonRaw', 'gsm80PctRaw'] as const;
    for (const f of fields) {
      const v = dto[f];
      if (v != null && typeof v !== 'string') throw new BadRequestException({ code: 'INVALID_VALUE', message: `${f} must be string or null` });
      if (typeof v === 'string' && v.length > 64) throw new BadRequestException({ code: 'VALUE_TOO_LONG', message: `${f} max 64 chars` });
    }
    // T.7 §5–§8: numeric MEASURE fields are numeric-only; comparators and the
    // quota flag are controlled SELECT values, never free text.
    for (const f of ['batteryLevelRaw', 'wifiCurrentRaw', 'wifiPrevRaw', 'gsmCurrentRaw', 'gsmPrevRaw'] as const) {
      if (!isNumericValue(dto[f])) throw new BadRequestException({ code: 'INVALID_NUMERIC', message: `${f} must be numeric (digits, optional decimals)` });
    }
    if (dto.batteryLevelRaw != null && dto.batteryLevelRaw !== '') {
      const n = Number((dto.batteryLevelRaw as string).trim());
      if (!Number.isFinite(n) || n < 0 || n > 100) throw new BadRequestException({ code: 'INVALID_BATTERY', message: 'batteryLevelRaw must be 0-100' });
    }
    for (const f of ['wifiComparisonRaw', 'gsmComparisonRaw'] as const) {
      if (!isComparator(dto[f])) throw new BadRequestException({ code: 'INVALID_COMPARATOR', message: `${f} must be < or >` });
    }
    if (!isQuotaFlag(dto.gsm80PctRaw)) throw new BadRequestException({ code: 'INVALID_QUOTA_FLAG', message: 'gsm80PctRaw must be <, >, O, or N' });
    const data: Record<string, string | null> = {};
    for (const f of fields) data[f] = (dto[f] as string) ?? null;
    const row = await this.prisma.deviceManagementEntry.upsert({
      where: { reportId_reportDeviceId: { reportId, reportDeviceId } },
      create: { reportId, reportDeviceId, ...data } as any,
      update: { ...data } as any,
    });
    await this.record('2.3', reportId, actor, meta, { reportDeviceId });
    return row;
  }

  async upsertInspection(reportId: string, reportDeviceId: string, dto: { parameterCode: string; status?: string | null; findingNote?: string | null }, actor?: AuthActor, meta?: Meta) {
    await this.reportDevice(reportId, reportDeviceId);
    if (!(INSPECTION_PARAMS as readonly string[]).includes(dto.parameterCode)) {
      throw new BadRequestException({ code: 'INVALID_PARAMETER', message: `parameterCode must be one of ${INSPECTION_PARAMS.join(', ')}` });
    }
    if (dto.status !== undefined && dto.status !== null && dto.status !== 'O' && dto.status !== 'N') {
      throw new BadRequestException({ code: 'INVALID_STATUS', message: 'status must be O, N, or null (blank)' });
    }
    if (dto.findingNote != null && dto.findingNote.length > 2000) throw new BadRequestException({ code: 'NOTE_TOO_LONG', message: 'findingNote max 2000 chars' });
    const row = await this.prisma.preventiveInspectionEntry.upsert({
      where: { reportId_reportDeviceId_parameterCode: { reportId, reportDeviceId, parameterCode: dto.parameterCode } },
      create: { reportId, reportDeviceId, parameterCode: dto.parameterCode, status: dto.status ?? null, findingNote: dto.findingNote ?? null },
      update: { status: dto.status ?? null, findingNote: dto.findingNote ?? null },
    });
    await this.record('2.4', reportId, actor, meta, { reportDeviceId, parameterCode: dto.parameterCode });
    return row;
  }

  async createCorrective(reportId: string, dto: { reportDeviceId?: string | null; entryDate?: string | null; aliasText?: string | null; locationText?: string | null; anomaly?: string | null; solution?: string | null; status?: string | null }, actor?: AuthActor, meta?: Meta) {
    if (!isDateString(dto.entryDate ?? null)) throw new BadRequestException({ code: 'INVALID_DATE', message: 'entryDate must be YYYY-MM-DD or empty' });
    let rdId: string | null = null;
    let alias = dto.aliasText ?? null;
    let location = dto.locationText ?? null;
    if (dto.reportDeviceId) {
      const rd = await this.reportDevice(reportId, dto.reportDeviceId);
      rdId = rd!.id;
      alias = alias ?? rd!.aliasRaw;
      location = location ?? rd!.locationRaw;
    }
    for (const [k, v] of Object.entries({ anomaly: dto.anomaly, solution: dto.solution })) {
      if (v != null && v.length > 4000) throw new BadRequestException({ code: 'TEXT_TOO_LONG', message: `${k} max 4000 chars` });
    }
    if (dto.status != null && dto.status.length > 64) throw new BadRequestException({ code: 'STATUS_TOO_LONG', message: 'status max 64 chars (raw STRING, enum TBD)' });
    const row = await this.prisma.correctiveMaintenanceEntry.create({
      data: { reportId, reportDeviceId: rdId, entryDate: dto.entryDate ?? null, aliasText: alias, locationText: location, anomaly: dto.anomaly ?? null, solution: dto.solution ?? null, status: dto.status ?? null },
    });
    await this.record('2.5', reportId, actor, meta, { entryId: row.id });
    return { ...row, entryDateDisplay: toDisplay(row.entryDate) };
  }

  async deleteCorrective(reportId: string, entryId: string, actor?: AuthActor, meta?: Meta) {
    const existing = await this.prisma.correctiveMaintenanceEntry.findUnique({ where: { id: entryId } });
    if (!existing || existing.reportId !== reportId) throw new ForbiddenException({ code: 'REPORT_SCOPE_MISMATCH', message: 'entry does not belong to this report' });
    await this.prisma.correctiveMaintenanceEntry.delete({ where: { id: entryId } });
    await this.record('2.5', reportId, actor, meta, { entryId, deleted: true });
    return { deleted: true, id: entryId };
  }

  async upsertScheduleLink(reportId: string, dto: { url?: string | null; displayName?: string | null }, actor?: AuthActor, meta?: Meta) {
    if (!isHttpUrl(dto.url ?? null)) throw new BadRequestException({ code: 'INVALID_URL', message: 'url must be http(s) or empty' });
    if (dto.displayName != null && dto.displayName.length > 256) throw new BadRequestException({ code: 'NAME_TOO_LONG', message: 'displayName max 256 chars' });
    const row = await this.prisma.reportScheduleLink.upsert({
      where: { reportId },
      create: { reportId, url: dto.url ?? null, displayName: dto.displayName ?? null },
      update: { url: dto.url ?? null, displayName: dto.displayName ?? null },
    });
    await this.record('2.6', reportId, actor, meta, {});
    return row;
  }

  async uploadEvidence(reportId: string, reportDeviceId: string, evidenceType: string, file: Express.Multer.File, actor?: AuthActor, meta?: Meta) {
    await this.reportDevice(reportId, reportDeviceId);
    const t = (evidenceType || '').toUpperCase();
    if (!['BATTERY', 'WLAN', 'GSM'].includes(t)) throw new BadRequestException({ code: 'INVALID_EVIDENCE_TYPE', message: 'evidenceType must be BATTERY, WLAN, or GSM' });
    if (!file?.buffer || file.size === 0) throw new BadRequestException({ code: 'FILE_REJECTED', message: 'image file is required' });
    if (file.size > EVIDENCE_MAX_BYTES) throw new BadRequestException({ code: 'FILE_TOO_LARGE', message: 'image max 5MB' });
    if (!(EVIDENCE_MIME_ALLOW as readonly string[]).includes(file.mimetype)) {
      throw new BadRequestException({ code: 'UNSUPPORTED_MIME', message: 'only image/png and image/jpeg are supported' });
    }
    const kind = detectImageKind(file.buffer);
    if (!kind) throw new BadRequestException({ code: 'INVALID_IMAGE', message: 'file signature is not PNG/JPEG — executable content rejected' });
    const dims = imageDimensions(file.buffer, kind);
    const safeBase = (file.originalname || 'evidence').split(/[/\\]/).pop()!.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 100) || 'evidence';
    const ext = kind === 'png' ? 'png' : 'jpg';
    const key = `evidence/${reportId}/${reportDeviceId}/${t.toLowerCase()}-${Date.now()}-${safeBase}.${ext}`;
    const { LocalFileStorage } = await import('../storage/file-storage');
    const storage = new LocalFileStorage();
    await storage.save(key, file.buffer);
    // One active slot per (report, device, type): replace the existing row for
    // this slot only. Other types for the same device are untouched.
    const previous = await this.prisma.reportEvidence.findFirst({ where: { reportId, reportDeviceId, evidenceType: t } });
    const row = previous
      ? await this.prisma.reportEvidence.update({
          where: { id: previous.id },
          data: {
            fileName: safeBase, objectKey: key,
            mimeType: kind === 'png' ? 'image/png' : 'image/jpeg', fileSize: file.buffer.length,
            width: dims?.width ?? null, height: dims?.height ?? null, uploadedBy: actor?.userId ?? null,
          },
        })
      : await this.prisma.reportEvidence.create({
          data: {
            reportId, reportDeviceId, evidenceType: t, fileName: safeBase, objectKey: key,
            mimeType: kind === 'png' ? 'image/png' : 'image/jpeg', fileSize: file.buffer.length,
            width: dims?.width ?? null, height: dims?.height ?? null, uploadedBy: actor?.userId ?? null,
          },
        });
    if (previous && previous.objectKey !== key) {
      try { await storage.delete(previous.objectKey); } catch { /* old bytes best-effort */ }
    }
    if (actor) {
      await this.audit?.record({
        actorUserId: actor.userId, actorRole: actor.role,
        action: previous ? 'REPORT_EVIDENCE_REPLACED' : 'REPORT_EVIDENCE_UPLOADED',
        entityType: 'ReportEvidence', entityId: row.id,
        metadata: { reportId, reportDeviceId, evidenceType: t, fileSize: file.buffer.length, replaced: !!previous },
        ipAddress: meta?.ipAddress, userAgent: meta?.userAgent,
      });
    }
    return { ...row, replaced: !!previous };
  }

  async deleteEvidence(reportId: string, evidenceId: string, actor?: AuthActor, meta?: Meta) {
    const existing = await this.prisma.reportEvidence.findUnique({ where: { id: evidenceId } });
    if (!existing || existing.reportId !== reportId) throw new ForbiddenException({ code: 'REPORT_SCOPE_MISMATCH', message: 'evidence does not belong to this report' });
    const { LocalFileStorage } = await import('../storage/file-storage');
    try { await new LocalFileStorage().delete(existing.objectKey); } catch { /* bytes best-effort */ }
    await this.prisma.reportEvidence.delete({ where: { id: evidenceId } });
    if (actor) {
      await this.audit?.record({
        actorUserId: actor.userId, actorRole: actor.role, action: 'REPORT_EVIDENCE_DELETED',
        entityType: 'ReportEvidence', entityId: evidenceId,
        metadata: { reportId, evidenceType: existing.evidenceType },
        ipAddress: meta?.ipAddress, userAgent: meta?.userAgent,
      });
    }
    return { deleted: true, id: evidenceId };
  }

  async sectionData(reportId: string) {
    const [schedules, durations, managements, inspections, corrective, link, evidences] = await Promise.all([
      this.prisma.preventiveScheduleEntry.findMany({ where: { reportId } }),
      this.prisma.callDurationEntry.findMany({ where: { reportId } }),
      this.prisma.deviceManagementEntry.findMany({ where: { reportId } }),
      this.prisma.preventiveInspectionEntry.findMany({ where: { reportId } }),
      this.prisma.correctiveMaintenanceEntry.findMany({ where: { reportId }, orderBy: { createdAt: 'asc' } }),
      this.prisma.reportScheduleLink.findUnique({ where: { reportId } }),
      this.prisma.reportEvidence.findMany({ where: { reportId }, orderBy: { createdAt: 'asc' } }),
    ]);
    const withDisplay = (r: any) => ({
      ...r,
      plannedCurrentDisplay: toDisplay(r.plannedCurrent),
      realizedCurrentDisplay: toDisplay(r.realizedCurrent),
      plannedNextDisplay: toDisplay(r.plannedNext),
    });
    return {
      schedules: schedules.map(withDisplay),
      durations,
      managements,
      inspections,
      corrective: corrective.map((c: any) => ({ ...c, entryDateDisplay: toDisplay(c.entryDate) })),
      scheduleLink: link,
      evidences: evidences.map((e: any) => ({ ...e, url: `/reports/${reportId}/evidence/${e.id}/file` })),
    };
  }
}

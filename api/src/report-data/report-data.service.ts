import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthActor } from '../audit/audit-actions';
import { detectImageKind, imageDimensions, EVIDENCE_MAX_BYTES, EVIDENCE_MIME_ALLOW, optimizeEvidenceImage } from './evidence.util';
import { LocalFileStorage } from '../storage/file-storage';
import { parseHmsSeconds, normalizeWholeSeconds } from '../common/time.util';
import { isoToDisplay as toDisplay } from '../common/date.util';
import {
  isDateString,
  isNumericValue,
  isComparator,
  isQuotaFlag,
  isHttpUrl,
  INSPECTION_PARAMS,
  MGMT_NUMERIC_FIELDS,
  MGMT_COMPARATOR_FIELDS,
} from './section-validation';

type Meta = { ipAddress?: string; userAgent?: string };

function ensureReportScope(reportDevice: { reportId: string } | null, reportId: string) {
  if (!reportDevice || reportDevice.reportId !== reportId) {
    throw new ForbiddenException({ code: 'REPORT_SCOPE_MISMATCH', message: 'reportDevice does not belong to this report' });
  }
}

// T.7 A: canonical duration is TOTAL SECONDS (integer >= 0).
// Accept HH:MM:SS string or total seconds number. Store both rawDuration (legacy) and durationSeconds.
// rawDuration is kept for legacy display compatibility; durationSeconds is authoritative for sums.
// parseHmsSeconds / normalizeWholeSeconds live in ../common/time.util (shared with report-assembly).

@Injectable()
export class ReportDataService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit?: AuditService,
    private readonly storage: LocalFileStorage = new LocalFileStorage(),
  ) {}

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
      hmsSeconds = parseHmsSeconds(rawHms);
      if (hmsSeconds === null) throw new BadRequestException({ code: 'INVALID_DURATION', message: 'duration must be HH:MM:SS' });
    }
    const rawSecondsIn = (dto as any).durationSeconds;
    const secondsProvided = rawSecondsIn !== undefined && rawSecondsIn !== null && rawSecondsIn !== '';
    const seconds = normalizeWholeSeconds(rawSecondsIn ?? null);
    if (secondsProvided && seconds === undefined) throw new BadRequestException({ code: 'INVALID_DURATION_SECONDS', message: 'durationSeconds must be whole seconds >= 0' });

    // Handle legacy durationMinutes if provided and canonical seconds not yet supplied
    let legacySecsFromMin: number | null = null;
    if (dto.durationMinutes !== undefined && dto.durationMinutes !== null && dto.durationMinutes !== '') {
      const minNorm = normalizeWholeSeconds(dto.durationMinutes);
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
    // lastCheckedRaw is legacy-only: Section 2.3 no longer renders the "Last Checked"
    // date field, so it is deliberately not written here. Writing it would clear a value
    // stored by an older client. The column stays in schema.prisma, and legacy payloads
    // are still format-checked by DeviceManagementDto (@Matches DATE_RE) at the API boundary.
    const fields = ['batteryLevelRaw', 'wifiCurrentRaw', 'wifiPrevRaw', 'wifiComparisonRaw', 'gsmCurrentRaw', 'gsmPrevRaw', 'gsmComparisonRaw', 'gsm80PctRaw'] as const;
    for (const f of fields) {
      const v = dto[f];
      if (v != null && typeof v !== 'string') throw new BadRequestException({ code: 'INVALID_VALUE', message: `${f} must be string or null` });
      if (typeof v === 'string' && v.length > 64) throw new BadRequestException({ code: 'VALUE_TOO_LONG', message: `${f} max 64 chars` });
    }
    // T.7 §5–§8: numeric MEASURE fields are numeric-only; comparators and the
    // quota flag are controlled SELECT values, never free text.
    for (const f of MGMT_NUMERIC_FIELDS) {
      if (!isNumericValue(dto[f])) throw new BadRequestException({ code: 'INVALID_NUMERIC', message: `${f} must be numeric (digits, optional decimals)` });
    }
    if (dto.batteryLevelRaw != null && dto.batteryLevelRaw !== '') {
      const n = Number((dto.batteryLevelRaw as string).trim());
      if (!Number.isFinite(n) || n < 0 || n > 100) throw new BadRequestException({ code: 'INVALID_BATTERY', message: 'batteryLevelRaw must be 0-100' });
    }
    for (const f of MGMT_COMPARATOR_FIELDS) {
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

  async batchUpsertDeviceManagement(
    reportId: string,
    items: Array<{ reportDeviceId: string; data: Record<string, string | null | undefined> }>,
    actor?: AuthActor,
    meta?: Meta,
  ) {
    const fields = ['batteryLevelRaw', 'wifiCurrentRaw', 'wifiPrevRaw', 'wifiComparisonRaw', 'gsmCurrentRaw', 'gsmPrevRaw', 'gsmComparisonRaw', 'gsm80PctRaw'] as const;
    const validatedItems: Array<{ reportDeviceId: string; data: Record<string, string | null> }> = [];

    for (const item of items) {
      await this.reportDevice(reportId, item.reportDeviceId);
      const dto = item.data;
      for (const f of fields) {
        const v = dto[f];
        if (v != null && typeof v !== 'string') throw new BadRequestException({ code: 'INVALID_VALUE', message: `${f} must be string or null` });
        if (typeof v === 'string' && v.length > 64) throw new BadRequestException({ code: 'VALUE_TOO_LONG', message: `${f} max 64 chars` });
      }
      for (const f of MGMT_NUMERIC_FIELDS) {
        if (!isNumericValue(dto[f])) throw new BadRequestException({ code: 'INVALID_NUMERIC', message: `${f} must be numeric (digits, optional decimals)` });
      }
      if (dto.batteryLevelRaw != null && dto.batteryLevelRaw !== '') {
        const n = Number((dto.batteryLevelRaw as string).trim());
        if (!Number.isFinite(n) || n < 0 || n > 100) throw new BadRequestException({ code: 'INVALID_BATTERY', message: 'batteryLevelRaw must be 0-100' });
      }
      for (const f of MGMT_COMPARATOR_FIELDS) {
        if (!isComparator(dto[f])) throw new BadRequestException({ code: 'INVALID_COMPARATOR', message: `${f} must be < or >` });
      }
      if (!isQuotaFlag(dto.gsm80PctRaw)) throw new BadRequestException({ code: 'INVALID_QUOTA_FLAG', message: 'gsm80PctRaw must be <, >, O, or N' });

      const data: Record<string, string | null> = {};
      for (const f of fields) data[f] = (dto[f] as string) ?? null;
      validatedItems.push({ reportDeviceId: item.reportDeviceId, data });
    }

    const rows = await this.prisma.$transaction(
      validatedItems.map(item =>
        this.prisma.deviceManagementEntry.upsert({
          where: { reportId_reportDeviceId: { reportId, reportDeviceId: item.reportDeviceId } },
          create: { reportId, reportDeviceId: item.reportDeviceId, ...item.data } as any,
          update: { ...item.data } as any,
        })
      )
    );
    await this.record('2.3', reportId, actor, meta, { batchCount: validatedItems.length });
    return rows;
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

  async batchUpsertInspection(
    reportId: string,
    items: Array<{ reportDeviceId: string; parameterCode: string; status?: string | null; findingNote?: string | null }>,
    actor?: AuthActor,
    meta?: Meta,
  ) {
    for (const item of items) {
      await this.reportDevice(reportId, item.reportDeviceId);
      if (!(INSPECTION_PARAMS as readonly string[]).includes(item.parameterCode)) {
        throw new BadRequestException({ code: 'INVALID_PARAMETER', message: `parameterCode must be one of ${INSPECTION_PARAMS.join(', ')}` });
      }
      if (item.status !== undefined && item.status !== null && item.status !== '' && item.status !== 'O' && item.status !== 'N') {
        throw new BadRequestException({ code: 'INVALID_STATUS', message: 'status must be O, N, or null (blank)' });
      }
      if (item.findingNote != null && item.findingNote.length > 2000) {
        throw new BadRequestException({ code: 'NOTE_TOO_LONG', message: 'findingNote max 2000 chars' });
      }
    }

    const rows = await this.prisma.$transaction(
      items.map(item => {
        const status = item.status === 'O' ? 'O' : item.status === 'N' ? 'N' : null;
        return this.prisma.preventiveInspectionEntry.upsert({
          where: { reportId_reportDeviceId_parameterCode: { reportId, reportDeviceId: item.reportDeviceId, parameterCode: item.parameterCode } },
          create: { reportId, reportDeviceId: item.reportDeviceId, parameterCode: item.parameterCode, status, findingNote: item.findingNote ?? null },
          update: { status, findingNote: item.findingNote ?? null },
        });
      })
    );
    await this.record('2.4', reportId, actor, meta, { batchCount: items.length });
    return rows;
  }

  async setAllInspectionOk(reportId: string, actor?: AuthActor, meta?: Meta) {
    const devices = await this.prisma.reportDevice.findMany({ where: { reportId }, select: { id: true } });
    if (!devices.length) return { updatedCount: 0 };

    const operations = devices.flatMap(d =>
      INSPECTION_PARAMS.map(param =>
        this.prisma.preventiveInspectionEntry.upsert({
          where: { reportId_reportDeviceId_parameterCode: { reportId, reportDeviceId: d.id, parameterCode: param } },
          create: { reportId, reportDeviceId: d.id, parameterCode: param, status: 'O' },
          update: { status: 'O' },
        })
      )
    );

    await this.prisma.$transaction(operations);
    await this.record('2.4', reportId, actor, meta, { setAllOk: true, deviceCount: devices.length, totalCount: operations.length });
    return { ok: true, deviceCount: devices.length, updatedCount: operations.length };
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

  async uploadEvidence(reportId: string, reportDeviceId: string, evidenceType: string, slotIndex: number, file: Express.Multer.File, actor?: AuthActor, meta?: Meta) {
    await this.reportDevice(reportId, reportDeviceId);
    const t = (evidenceType || '').toUpperCase();
    if (!['BATTERY', 'WLAN', 'GSM'].includes(t)) throw new BadRequestException({ code: 'INVALID_EVIDENCE_TYPE', message: 'evidenceType must be BATTERY, WLAN, or GSM' });
    // R-01-3: at most two images per category, identified by slot 0 or 1.
    if (slotIndex !== 0 && slotIndex !== 1) {
      throw new BadRequestException({ code: 'INVALID_SLOT_INDEX', message: 'slotIndex must be 0 or 1' });
    }
    if (!file?.buffer || file.size === 0) throw new BadRequestException({ code: 'FILE_REJECTED', message: 'image file is required' });
    if (file.size > EVIDENCE_MAX_BYTES) throw new BadRequestException({ code: 'FILE_TOO_LARGE', message: 'image max 10MB' });
    if (!(EVIDENCE_MIME_ALLOW as readonly string[]).includes(file.mimetype)) {
      throw new BadRequestException({ code: 'UNSUPPORTED_MIME', message: 'only image/png and image/jpeg are supported' });
    }
    const kind = detectImageKind(file.buffer);
    if (!kind) throw new BadRequestException({ code: 'INVALID_IMAGE', message: 'file signature is not PNG/JPEG — executable content rejected' });

    // Automatically optimize: resize to max 1400px, fix EXIF orientation, compress to compact JPEG/PNG
    const optimized = await optimizeEvidenceImage(file.buffer);
    const safeBase = (file.originalname || 'evidence').split(/[/\\]/).pop()!.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 100) || 'evidence';
    const ext = optimized.format === 'png' ? 'png' : 'jpg';
    const key = `evidence/${reportId}/${reportDeviceId}/${t.toLowerCase()}-s${slotIndex}-${Date.now()}-${safeBase}.${ext}`;
    await this.storage.save(key, optimized.buffer);

    // One row per (report, device, type, slot). The 4-column unique index is the
    // concurrency backstop: concurrent uploads to the SAME slot cannot both insert
    // (one wins, the other updates or is rejected) — no count-then-insert race.
    const previous = await this.prisma.reportEvidence.findUnique({
      where: { reportId_reportDeviceId_evidenceType_slotIndex: { reportId, reportDeviceId, evidenceType: t, slotIndex } },
    });
    const data = {
      fileName: safeBase, objectKey: key,
      mimeType: optimized.mimeType, fileSize: optimized.size,
      width: optimized.width ?? null, height: optimized.height ?? null, uploadedBy: actor?.userId ?? null,
    };
    let row;
    if (previous) {
      row = await this.prisma.reportEvidence.update({ where: { id: previous.id }, data });
    } else {
      try {
        row = await this.prisma.reportEvidence.create({
          data: { reportId, reportDeviceId, evidenceType: t, slotIndex, ...data },
        });
      } catch (e: any) {
        // P2002 = unique violation. A concurrent request inserted this exact slot
        // first. Re-read and update that row instead of creating a duplicate, so
        // the category never exceeds two rows and the request still succeeds.
        if (e?.code === 'P2002') {
          const raced = await this.prisma.reportEvidence.findUnique({
            where: { reportId_reportDeviceId_evidenceType_slotIndex: { reportId, reportDeviceId, evidenceType: t, slotIndex } },
          });
          if (!raced) throw e;
          row = await this.prisma.reportEvidence.update({ where: { id: raced.id }, data });
          // The concurrent winner's old bytes are now superseded — remove them.
          if (raced.objectKey && raced.objectKey !== key) {
            try { await this.storage.delete(raced.objectKey); } catch { /* superseded bytes best-effort */ }
          }
          if (actor) {
            await this.audit?.record({
              actorUserId: actor.userId, actorRole: actor.role,
              action: 'REPORT_EVIDENCE_REPLACED', entityType: 'ReportEvidence', entityId: row.id,
              metadata: { reportId, reportDeviceId, evidenceType: t, slotIndex, fileSize: file.buffer.length, replaced: true },
              ipAddress: meta?.ipAddress, userAgent: meta?.userAgent,
            });
          }
          return { id: row.id, evidenceType: t, slotIndex, fileName: row.fileName, replaced: true };
        }
        throw e;
      }
    }
    if (previous && previous.objectKey !== key) {
      try { await this.storage.delete(previous.objectKey); } catch { /* old bytes best-effort */ }
    }
    if (actor) {
      await this.audit?.record({
        actorUserId: actor.userId, actorRole: actor.role,
        action: previous ? 'REPORT_EVIDENCE_REPLACED' : 'REPORT_EVIDENCE_UPLOADED',
        entityType: 'ReportEvidence', entityId: row.id,
        metadata: { reportId, reportDeviceId, evidenceType: t, slotIndex, fileSize: file.buffer.length, replaced: !!previous },
        ipAddress: meta?.ipAddress, userAgent: meta?.userAgent,
      });
    }
    return { id: row.id, evidenceType: t, slotIndex, fileName: row.fileName, replaced: !!previous };
  }

  async deleteEvidence(reportId: string, evidenceId: string, actor?: AuthActor, meta?: Meta) {
    const existing = await this.prisma.reportEvidence.findUnique({ where: { id: evidenceId } });
    if (!existing || existing.reportId !== reportId) throw new ForbiddenException({ code: 'REPORT_SCOPE_MISMATCH', message: 'evidence does not belong to this report' });
    try { await this.storage.delete(existing.objectKey); } catch { /* bytes best-effort */ }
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

  async getSectionNotes(reportId: string): Promise<Record<string, string>> {
    const key = `section-notes/${reportId}.json`;
    if (await this.storage.exists(key)) {
      try {
        const buf = await this.storage.read(key);
        const parsed = JSON.parse(buf.toString('utf-8'));
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      } catch {
        // Fallback default empty
      }
    }
    return {};
  }

  async saveSectionNote(reportId: string, sectionKey: string, note: string | null, actor?: AuthActor, meta?: Meta) {
    const existing = await this.getSectionNotes(reportId);
    const trimmed = note ? note.trim() : '';
    existing[sectionKey] = trimmed;
    const key = `section-notes/${reportId}.json`;
    await this.storage.save(key, Buffer.from(JSON.stringify(existing, null, 2), 'utf-8'));
    await this.record(`note_${sectionKey}`, reportId, actor, meta, { sectionKey, noteLength: trimmed.length });
    return existing;
  }

  async saveAllSectionNotes(reportId: string, notes: Record<string, string>, actor?: AuthActor, meta?: Meta) {
    const existing = await this.getSectionNotes(reportId);
    for (const [k, v] of Object.entries(notes)) {
      existing[k] = v ? String(v).trim() : '';
    }
    const key = `section-notes/${reportId}.json`;
    await this.storage.save(key, Buffer.from(JSON.stringify(existing, null, 2), 'utf-8'));
    await this.record('notes_all', reportId, actor, meta, { count: Object.keys(notes).length });
    return existing;
  }

  async sectionData(reportId: string) {
    const [schedules, durations, managements, inspections, corrective, link, evidences, notes] = await Promise.all([
      this.prisma.preventiveScheduleEntry.findMany({ where: { reportId } }),
      this.prisma.callDurationEntry.findMany({ where: { reportId } }),
      this.prisma.deviceManagementEntry.findMany({ where: { reportId } }),
      this.prisma.preventiveInspectionEntry.findMany({ where: { reportId } }),
      this.prisma.correctiveMaintenanceEntry.findMany({ where: { reportId }, orderBy: { createdAt: 'asc' } }),
      this.prisma.reportScheduleLink.findUnique({ where: { reportId } }),
      this.prisma.reportEvidence.findMany({
        where: { reportId }, orderBy: { createdAt: 'asc' },
        select: { id: true, reportDeviceId: true, evidenceType: true, slotIndex: true, fileName: true },
      }),
      this.getSectionNotes(reportId),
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
      notes: notes ?? {},
    };
  }

  async pullPreviousPeriodData(reportId: string, actor?: AuthActor, meta?: Meta) {
    const currentReport = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: { reportDevices: true },
    });
    if (!currentReport) throw new NotFoundException('Report not found');

    const previousReport = await this.prisma.report.findFirst({
      where: {
        area: currentReport.area,
        id: { not: currentReport.id },
        periodEnd: { lte: currentReport.periodStart },
      },
      orderBy: { periodEnd: 'desc' },
      include: {
        reportDevices: true,
        scheduleEntries: true,
        deviceManagements: true,
      },
    });

    if (!previousReport) {
      return {
        ok: false,
        message: 'Tidak ditemukan laporan periode sebelumnya untuk area ini.',
        updatedDevices: 0,
      };
    }

    let updatedMgmt = 0;
    let updatedSched = 0;

    for (const rd of currentReport.reportDevices) {
      const prevRd = previousReport.reportDevices.find(
        (p) =>
          (rd.deviceId && p.deviceId === rd.deviceId) ||
          (p.aliasNormalized && p.aliasNormalized === rd.aliasNormalized),
      );
      if (!prevRd) continue;

      // 1. Seksi 2.3: Set previous values from previous report's current values
      const prevMgmt = previousReport.deviceManagements.find(
        (m) => m.reportDeviceId === prevRd.id,
      );
      if (prevMgmt && (prevMgmt.wifiCurrentRaw || prevMgmt.gsmCurrentRaw)) {
        await this.prisma.deviceManagementEntry.upsert({
          where: {
            reportId_reportDeviceId: {
              reportId: currentReport.id,
              reportDeviceId: rd.id,
            },
          },
          create: {
            reportId: currentReport.id,
            reportDeviceId: rd.id,
            wifiPrevRaw: prevMgmt.wifiCurrentRaw,
            gsmPrevRaw: prevMgmt.gsmCurrentRaw,
          },
          update: {
            wifiPrevRaw: prevMgmt.wifiCurrentRaw,
            gsmPrevRaw: prevMgmt.gsmCurrentRaw,
          },
        });
        updatedMgmt++;
      }

      // 2. Seksi 2.1: Set plannedCurrent from previous report's plannedNext
      const prevSched = previousReport.scheduleEntries.find(
        (s) => s.reportDeviceId === prevRd.id,
      );
      if (prevSched && prevSched.plannedNext) {
        await this.prisma.preventiveScheduleEntry.upsert({
          where: {
            reportId_reportDeviceId: {
              reportId: currentReport.id,
              reportDeviceId: rd.id,
            },
          },
          create: {
            reportId: currentReport.id,
            reportDeviceId: rd.id,
            plannedCurrent: prevSched.plannedNext,
          },
          update: {
            plannedCurrent: prevSched.plannedNext,
          },
        });
        updatedSched++;
      }
    }

    await this.record('2.3', reportId, actor, meta, {
      action: 'pull-previous',
      previousReportId: previousReport.id,
      updatedMgmt,
      updatedSched,
    });

    const prevStartStr = previousReport.periodStart.toISOString().slice(0, 10);
    const prevEndStr = previousReport.periodEnd.toISOString().slice(0, 10);

    return {
      ok: true,
      previousReportId: previousReport.id,
      previousPeriod: `${prevStartStr} s.d. ${prevEndStr}`,
      updatedDevices: Math.max(updatedMgmt, updatedSched),
      message: `Berhasil menyalin data dari laporan periode ${prevStartStr} s.d. ${prevEndStr} (${updatedMgmt} data kuota P-1, ${updatedSched} jadwal rencana).`,
    };
  }
}

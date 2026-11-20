import { BadRequestException, ConflictException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { computeReportContentFingerprint } from './report-content-fingerprint';
import { ReportValidationService } from './report-validation.service';
import { ReportAssemblyService } from '../report-assembly/report-assembly.service';
import { DocxTemplateService } from '../report-generator/docx-template.service';
import { ReportGeneratorService } from '../report-generator/report-generator.service';
import { AuditService } from '../audit/audit.service';
import { AuthActor } from '../audit/audit-actions';
import { LocalFileStorage } from '../storage/file-storage';
import {
  GOTENBERG_TIMEOUT_MS,
  GotenbergClient,
  GotenbergConversionError,
  GotenbergMergeError,
} from './gotenberg.client';

export type WorkflowFailureCode =
  | 'VALIDATION_FAILURE'
  | 'TEMPLATE_FAILURE'
  | 'GENERATION_FAILURE'
  | 'STRUCTURAL_VALIDATION_FAILURE'
  | 'STORAGE_FAILURE';

@Injectable()
export class ReportWorkflowService {
  private generating = new Map<string, Promise<any>>();
  private readonly logger = new Logger('ReportWorkflow');

  constructor(
    private readonly prisma: PrismaService,
    private readonly validationService: ReportValidationService,
    private readonly assemblyService: ReportAssemblyService,
    private readonly tpl: DocxTemplateService,
    private readonly generator: ReportGeneratorService,
    private readonly gotenberg: GotenbergClient,
    private readonly audit?: AuditService,
    private readonly storage?: LocalFileStorage,
  ) {}


  private async recordAudit(action: 'REPORT_VALIDATED' | 'REPORT_GENERATED', entityId: string, metadata: Record<string, unknown>, actor?: AuthActor, reqMeta?: { ipAddress?: string; userAgent?: string }) {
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

  /**
   * Fingerprint of everything that would go into the DOCX right now.
   *
   * Queries mirror `ReportAssemblyService.assemble()` one-for-one so the
   * fingerprint can never drift from the generator's actual input. Rows are
   * ordered by primary key: order only affects determinism here, not output.
   */
  private async computeContentFingerprint(reportId: string, report: {
    title: string;
    region: string;
    area: string;
    periodStart: Date;
    periodEnd: Date;
    contractNumber: string | null;
    templateVersion: string;
    reportVersion: number;
  }): Promise<string> {
    const p = this.prisma as any;
    const [devices, schedules, durations, managements, inspections, corrective, scheduleLink, evidences, permits] = await Promise.all([
      p.reportDevice.findMany({ where: { reportId }, orderBy: { id: 'asc' } }),
      p.preventiveScheduleEntry.findMany({ where: { reportId }, orderBy: { id: 'asc' } }),
      p.callDurationEntry.findMany({ where: { reportId }, orderBy: { id: 'asc' } }),
      p.deviceManagementEntry.findMany({ where: { reportId }, orderBy: { id: 'asc' } }),
      p.preventiveInspectionEntry.findMany({ where: { reportId }, orderBy: { id: 'asc' } }),
      p.correctiveMaintenanceEntry.findMany({ where: { reportId }, orderBy: { id: 'asc' } }),
      p.reportScheduleLink.findUnique({ where: { reportId } }),
      p.reportEvidence.findMany({ where: { reportId }, orderBy: { id: 'asc' } }),
      p.permitAttachment.findMany({ where: { reportId }, orderBy: { id: 'asc' } }),
    ]);

    // `assemble()` embeds the FIRST permit (permitAttachments[0], no explicit
    // order, i.e. insertion order). Match that: earliest row wins, so a permit
    // swap changes the output and must invalidate reuse.
    const permit = Array.isArray(permits) && permits.length > 0 ? permits[0] : null;

    return computeReportContentFingerprint({
      // Deliberately excludes `status` and `generatedAt`, which the generator
      // itself writes — see the module comment in report-content-fingerprint.ts.
      report: {
        title: report.title,
        region: report.region,
        area: report.area,
        periodStart: report.periodStart,
        periodEnd: report.periodEnd,
        contractNumber: report.contractNumber,
        templateVersion: report.templateVersion,
        reportVersion: report.reportVersion,
      },
      devices: devices.map((d: any) => ({
        id: d.id, deviceId: d.deviceId, aliasRaw: d.aliasRaw, aliasNormalized: d.aliasNormalized,
        serialNumberRaw: d.serialNumberRaw, subscribeNumberRaw: d.subscribeNumberRaw,
        gsmNumberRaw: d.gsmNumberRaw, imei1Raw: d.imei1Raw, imei2Raw: d.imei2Raw,
        locationRaw: d.locationRaw, radioTypeRaw: d.radioTypeRaw,
        groupingChannelRaw: d.groupingChannelRaw, snapshotAt: d.snapshotAt,
      })),
      schedules: schedules.map((s: any) => ({
        id: s.id, reportDeviceId: s.reportDeviceId, plannedCurrent: s.plannedCurrent,
        realizedCurrent: s.realizedCurrent, description: s.description, plannedNext: s.plannedNext,
      })),
      durations: durations.map((d: any) => ({
        id: d.id, reportDeviceId: d.reportDeviceId, rawDuration: d.rawDuration,
        durationMinutes: d.durationMinutes, durationSeconds: d.durationSeconds, note: d.note,
      })),
      managements: managements.map((m: any) => ({
        id: m.id, reportDeviceId: m.reportDeviceId, lastCheckedRaw: m.lastCheckedRaw,
        batteryLevelRaw: m.batteryLevelRaw, wifiCurrentRaw: m.wifiCurrentRaw, wifiPrevRaw: m.wifiPrevRaw,
        wifiComparisonRaw: m.wifiComparisonRaw, gsmCurrentRaw: m.gsmCurrentRaw, gsmPrevRaw: m.gsmPrevRaw,
        gsmComparisonRaw: m.gsmComparisonRaw, gsm80PctRaw: m.gsm80PctRaw,
      })),
      inspections: inspections.map((i: any) => ({
        id: i.id, reportDeviceId: i.reportDeviceId, parameterCode: i.parameterCode,
        status: i.status, findingNote: i.findingNote,
      })),
      corrective: corrective.map((c: any) => ({
        id: c.id, reportDeviceId: c.reportDeviceId, entryDate: c.entryDate, aliasText: c.aliasText,
        locationText: c.locationText, anomaly: c.anomaly, solution: c.solution, status: c.status,
      })),
      scheduleLink: scheduleLink ? { url: scheduleLink.url, displayName: scheduleLink.displayName } : null,
      evidences: evidences.map((e: any) => ({
        id: e.id, reportDeviceId: e.reportDeviceId, evidenceType: e.evidenceType, slotIndex: e.slotIndex,
        fileName: e.fileName, objectKey: e.objectKey, mimeType: e.mimeType,
        fileSize: e.fileSize, width: e.width, height: e.height,
      })),
      permit: permit ? { id: permit.id, fileName: permit.fileName, objectKey: permit.objectKey, mimeType: permit.mimeType, fileSize: permit.fileSize } : null,
    });
  }

  /**
   * Fingerprint recorded when a given artifact was generated.
   *
   * Persisted in `audit_logs.metadata` — the column already documented as
   * "JSON forensic context (counts, hashes, before/after)" — so no schema
   * change is needed. Returns null when no record exists (actor-less internal
   * generation, or a pruned audit trail); callers must then treat the artifact
   * as unverifiable and regenerate rather than serve it.
   */
  private async persistedFingerprintFor(reportId: string, fileId: string): Promise<string | null> {
    try {
      const rows = await (this.prisma as any).auditLog.findMany({
        where: { entityType: 'Report', entityId: reportId, action: 'REPORT_GENERATED' },
        orderBy: { createdAt: 'desc' },
        take: 25,
      });
      for (const row of rows ?? []) {
        if (!row?.metadata) continue;
        let meta: any;
        try { meta = JSON.parse(row.metadata); } catch { continue; }
        if (meta?.reportFileId === fileId && typeof meta.contentFingerprint === 'string') {
          return meta.contentFingerprint;
        }
      }
    } catch {
      /* audit table unavailable — caller fails safe */
    }
    return null;
  }

  async validateReport(reportId: string, actor?: AuthActor, reqMeta?: { ipAddress?: string; userAgent?: string }) {
    const res = await this.validationService.validateReport(reportId);
    await this.recordAudit('REPORT_VALIDATED', reportId, { passed: res.passed, overallStatus: res.overallStatus, checks: res.checks?.length ?? 0, result: res.passed ? 'VALIDATED' : 'VALIDATION_FAILED' }, actor, reqMeta);
    return res;
  }

  async generateReport(reportId: string, actor?: AuthActor, reqMeta?: { ipAddress?: string; userAgent?: string }): Promise<{
    reportId: string;
    status: string;
    reused: boolean;
    reportFile: any | null;
    sourceHash: string;
    generatedHash: string | null;
    validation: any;
    reportVersion: number;
  }> {
    if (this.generating.has(reportId)) {
      throw new ConflictException({ code: 'GENERATION_IN_PROGRESS', message: 'Report generation already in progress', retryAfter: 2 });
    }
    const p = this.doGenerate(reportId, actor, reqMeta);
    this.generating.set(reportId, p);
    try {
      const res = await p;
      return res;
    } finally {
      this.generating.delete(reportId);
    }
  }

  private async doGenerate(reportId: string, actor?: AuthActor, reqMeta?: { ipAddress?: string; userAgent?: string }) {
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw new BadRequestException({ code: 'VALIDATION_FAILURE', message: 'report not found' });
    if (report.status === 'ARCHIVED') throw new BadRequestException({ code: 'VALIDATION_FAILURE', message: 'Report is archived and cannot be regenerated' });

    const validation = await this.validationService.validateReport(reportId);
    if (!validation.passed) {
      throw new BadRequestException({ code: 'VALIDATION_FAILURE', message: 'Report validation failed', validation });
    }

    const { hash: templateHash } = this.tpl.loadZip();

    // Content fingerprint of what a regeneration would produce right now.
    // Computed before the reuse decision so the decision can compare it against
    // the fingerprint recorded when the candidate artifact was generated.
    const contentFingerprint = await this.computeContentFingerprint(reportId, report);

    const existingFiles = await this.prisma.reportFile.findMany({ where: { reportId }, orderBy: { createdAt: 'desc' } });
    const exactMatch = existingFiles.find(f => f.templateVersion === templateHash && f.fileName.endsWith(`_v${report.reportVersion}.docx`));
    if (exactMatch) {
      // Reuse requires BOTH the template hash AND the complete content
      // fingerprint to match. Any content change (section data 2.1–2.7,
      // condition/maintenance, inspections, corrective actions, evidence
      // bytes, permit, period, or metadata) moves the fingerprint, so the
      // artifact is regenerated instead of served stale.
      const persisted = await this.persistedFingerprintFor(reportId, exactMatch.id);
      const contentMatches = persisted !== null && persisted === contentFingerprint;
      if (!contentMatches) {
        this.logger.log(`DOCX reuse rejected for report=${reportId} file=${exactMatch.id}: content fingerprint mismatch (persisted=${persisted ? 'present' : 'absent'})`);
      }
      try {
        const exists = this.storage ? await this.storage.exists(exactMatch.objectKey) : (await import('fs')).existsSync(exactMatch.objectKey);
        if (exists && contentMatches) {
          await this.recordAudit('REPORT_GENERATED', reportId, { reportVersion: report.reportVersion, templateHash, contentFingerprint, reportFileId: exactMatch.id, result: 'REUSED' }, actor, reqMeta);
          return {
            reportId,
            status: 'GENERATED',
            reused: true,
            reportFile: { id: exactMatch.id, fileName: exactMatch.fileName, fileType: exactMatch.fileType, templateVersion: exactMatch.templateVersion, fileSize: exactMatch.fileSize, createdAt: exactMatch.createdAt.toISOString() },
            sourceHash: templateHash,
            generatedHash: null,
            validation,
            reportVersion: report.reportVersion,
          };
        }
      } catch {}
    }

    let result: { outPath: string; sourceHash: string; generatedHash: string; reportFileId: string | null; validation: any; reportVersion?: number; status?: string; generatedAt?: Date };
    try {
      result = await this.generator.generateReportDocx(reportId);
    } catch (e: any) {
      const msg = e?.message ?? String(e);
      const code: WorkflowFailureCode = msg.includes('assembly validation') ? 'VALIDATION_FAILURE'
        : msg.includes('template pre-validation') ? 'TEMPLATE_FAILURE'
        : msg.includes('structural') || msg.includes('fidelity') ? 'STRUCTURAL_VALIDATION_FAILURE'
        : 'GENERATION_FAILURE';
      throw new BadRequestException({ code, message: msg });
    }

    if (!result.reportFileId) {
      throw new BadRequestException({ code: 'STRUCTURAL_VALIDATION_FAILURE', message: 'Structural/fidelity validation failed — ReportFile not persisted', validation: result.validation });
    }

    const reportFile = await this.prisma.reportFile.findUnique({ where: { id: result.reportFileId } });

    await this.recordAudit('REPORT_GENERATED', reportId, { reportVersion: result.reportVersion ?? report.reportVersion, templateHash: result.sourceHash, contentFingerprint, generatedHash: result.generatedHash, reportFileId: result.reportFileId, result: 'GENERATED' }, actor, reqMeta);

    return {
      reportId,
      status: result.status ?? 'GENERATED',
      reused: false,
      reportFile: reportFile ? { id: reportFile.id, fileName: reportFile.fileName, fileType: reportFile.fileType, templateVersion: reportFile.templateVersion, fileSize: reportFile.fileSize, createdAt: reportFile.createdAt.toISOString() } : null,
      sourceHash: result.sourceHash,
      generatedHash: result.generatedHash,
      validation,
      reportVersion: result.reportVersion ?? report.reportVersion,
    };
  }

  async getFiles(reportId: string) {
    await this.ensureReport(reportId);
    return this.prisma.reportFile.findMany({ where: { reportId }, orderBy: { createdAt: 'desc' }, select: { id: true, reportId: true, fileType: true, fileName: true, templateVersion: true, fileSize: true, createdAt: true } });
  }

  async getFile(reportId: string, fileId: string) {
    await this.ensureReport(reportId);
    const file = await this.prisma.reportFile.findFirst({ where: { id: fileId, reportId } });
    if (!file) throw new BadRequestException('file not found');
    const { objectKey: _, ...safe } = file;
    return safe;
  }

  private async getFileInternal(reportId: string, fileId: string) {
    await this.ensureReport(reportId);
    const file = await this.prisma.reportFile.findFirst({ where: { id: fileId, reportId } });
    if (!file) throw new BadRequestException('file not found');
    return file;
  }

  async downloadFile(reportId: string, fileId: string): Promise<{ fileName: string; mimeType: string; buffer: Buffer }> {
    const file = await this.getFileInternal(reportId, fileId);
    try {
      const buffer = this.storage
        ? await this.storage.read(file.objectKey)
        : await (await import('fs')).promises.readFile(file.objectKey);
      return { fileName: file.fileName, mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer };
    } catch {
      throw new BadRequestException({ code: 'FILE_NOT_FOUND', message: 'Generated file is missing on storage. Re-run Generate to recreate it.' });
    }
  }

  async downloadPdf(reportId: string, fileId: string): Promise<{ fileName: string; mimeType: string; buffer: Buffer }> {
    const { fileName, buffer } = await this.downloadFile(reportId, fileId);
    const pdfName = fileName.replace(/\.docx$/i, '.pdf');
    try {
      const converted = await this.gotenberg.convertDocxToPdf(buffer, fileName);
      // R-01-7 Task D: PDF permits cannot live inside the DOCX, so they are
      // appended to the converted PDF as extra pages.
      const pdfPermits = await this.loadPdfPermits(reportId);
      if (pdfPermits.length === 0) {
        return { fileName: pdfName, mimeType: 'application/pdf', buffer: converted };
      }
      return { fileName: pdfName, mimeType: 'application/pdf', buffer: await this.gotenberg.mergePdfs(converted, pdfName, pdfPermits) };
    } catch (e) {
      if (e instanceof GotenbergMergeError) {
        this.logger.warn(`PDF permit merge failed for fileId=${fileId} (${e.causeCode ?? e.kind})`);
        throw new BadRequestException({
          code: 'PERMIT_MERGE_FAILED',
          message: 'PDF conversion succeeded but the permit letter could not be appended. Download DOCX or retry.',
        });
      }
      if (e instanceof GotenbergConversionError) {
        if (e.kind === 'upstream') {
          // The upstream status is safe to log; the URL and body are not.
          this.logger.warn(`PDF conversion: Gotenberg responded non-2xx (status=${e.status}) for fileId=${fileId}`);
        } else if (e.kind === 'timeout') {
          this.logger.warn(`PDF conversion: timed out after ${GOTENBERG_TIMEOUT_MS}ms for fileId=${fileId}`);
        } else {
          // Connection-level failure (DNS / ECONNREFUSED / TLS / socket). Log a
          // short, sanitized reason only — never the URL, headers, or body.
          this.logger.warn(`PDF conversion: connection failure for fileId=${fileId} (${e.causeCode ?? 'Error'})`);
        }
      }
      throw new BadRequestException({ code: 'PDF_CONVERSION_FAILED', message: 'PDF conversion failed: Gotenberg is unreachable. Check GOTENBERG_URL or download DOCX instead.' });
    }
  }


  /**
   * Preview payload for a generated file.
   *
   * Returns the document as a PDF buffer suitable for inline rendering (the
   * browser can display PDFs natively). A stored PDF file is served as-is; a
   * stored DOCX is rendered to PDF through the same Gotenberg pipeline used by
   * `downloadPdf`, so the preview matches the downloadable PDF exactly.
   */
  async getFilePreview(reportId: string, fileId: string): Promise<{ fileName: string; mimeType: string; buffer: Buffer }> {
    const file = await this.getFileInternal(reportId, fileId);
    if ((file.fileType || '').toUpperCase() === 'PDF') {
      try {
        const buffer = this.storage
          ? await this.storage.read(file.objectKey)
          : await (await import('fs')).promises.readFile(file.objectKey);
        return { fileName: file.fileName, mimeType: 'application/pdf', buffer };
      } catch {
        throw new BadRequestException({ code: 'FILE_NOT_FOUND', message: 'Generated file is missing on storage. Re-run Generate to recreate it.' });
      }
    }
    return this.downloadPdf(reportId, fileId);
  }

  /** R-01-7 Task D: PDF permits (scanned permit letters) for a report, oldest first. */
  private async loadPdfPermits(reportId: string): Promise<{ fileName: string; bytes: Buffer }[]> {
    let recs: any[] = [];
    try {
      recs = await (this.prisma as any).permitAttachment.findMany({
        where: { reportId },
        orderBy: { createdAt: 'asc' },
      });
    } catch {
      return [];
    }
    const { detectPermitKind } = await import('../attachments/permit.util');
    const out: { fileName: string; bytes: Buffer }[] = [];
    for (const rec of recs) {
      try {
        const bytes = this.storage
          ? await this.storage.read(rec.objectKey)
          : await (await import('fs')).promises.readFile(rec.objectKey);
        if (detectPermitKind(bytes) === 'pdf') out.push({ fileName: rec.fileName || 'permit.pdf', bytes });
      } catch { /* missing bytes = skip this permit */ }
    }
    return out;
  }

  private async ensureReport(reportId: string) {

    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw new BadRequestException('report not found');
    return report;
  }
}



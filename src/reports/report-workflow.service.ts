import { BadRequestException, ConflictException, Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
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

  private snapshotHash(devices: { subscribeNumberRaw: string }[]): string {
    const joined = [...devices].map(d => d.subscribeNumberRaw ?? '').sort().join(',');
    return createHash('sha256').update(joined).digest('hex');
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

    const devices = await this.prisma.reportDevice.findMany({ where: { reportId }, orderBy: { subscribeNumberRaw: 'asc' } });
    const snapHash = this.snapshotHash(devices as any);
    const { hash: templateHash } = this.tpl.loadZip();

    const existingFiles = await this.prisma.reportFile.findMany({ where: { reportId }, orderBy: { createdAt: 'desc' } });
    const exactMatch = existingFiles.find(f => f.templateVersion === templateHash && f.fileName.endsWith(`_v${report.reportVersion}.docx`));
    if (exactMatch) {
      try {
        const exists = this.storage ? await this.storage.exists(exactMatch.objectKey) : (await import('fs')).existsSync(exactMatch.objectKey);
        if (exists) {
          await this.recordAudit('REPORT_GENERATED', reportId, { reportVersion: report.reportVersion, templateHash, reportFileId: exactMatch.id, result: 'REUSED' }, actor, reqMeta);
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

    await this.recordAudit('REPORT_GENERATED', reportId, { reportVersion: result.reportVersion ?? report.reportVersion, templateHash: result.sourceHash, generatedHash: result.generatedHash, reportFileId: result.reportFileId, result: 'GENERATED' }, actor, reqMeta);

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



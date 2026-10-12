import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ReportValidationService } from './report-validation.service';
import { ReportAssemblyService } from '../report-assembly/report-assembly.service';
import { DocxTemplateService } from '../report-generator/docx-template.service';
import { ReportGeneratorService } from '../report-generator/report-generator.service';
import { AuditService } from '../audit/audit.service';
import { AuthActor } from '../audit/audit-actions';
import { LocalFileStorage } from '../storage/file-storage';

export type WorkflowFailureCode =
  | 'VALIDATION_FAILURE'
  | 'TEMPLATE_FAILURE'
  | 'GENERATION_FAILURE'
  | 'STRUCTURAL_VALIDATION_FAILURE'
  | 'STORAGE_FAILURE';

@Injectable()
export class ReportWorkflowService {
  private generating = new Map<string, Promise<any>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly validationService: ReportValidationService,
    private readonly assemblyService: ReportAssemblyService,
    private readonly tpl: DocxTemplateService,
    private readonly generator: ReportGeneratorService,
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
            reportFile: { id: exactMatch.id, fileName: exactMatch.fileName, objectKey: exactMatch.objectKey, fileType: exactMatch.fileType, templateVersion: exactMatch.templateVersion, fileSize: exactMatch.fileSize, createdAt: exactMatch.createdAt.toISOString() },
            sourceHash: templateHash,
            generatedHash: null,
            validation,
            reportVersion: report.reportVersion,
          };
        }
      } catch {}
    }

    let result: { outPath: string; sourceHash: string; generatedHash: string; reportFileId: string | null; validation: any };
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

    const files = await this.prisma.reportFile.findMany({ where: { reportId }, orderBy: { createdAt: 'desc' } });
    const latest = files[0];
    const updated = await this.prisma.report.update({
      where: { id: reportId },
      data: { status: 'GENERATED' as any, generatedAt: new Date() },
    });

    const reportFile = await this.prisma.reportFile.findUnique({ where: { id: result.reportFileId } });

    await this.recordAudit('REPORT_GENERATED', reportId, { reportVersion: updated.reportVersion, templateHash: result.sourceHash, generatedHash: result.generatedHash, reportFileId: result.reportFileId, result: 'GENERATED' }, actor, reqMeta);

    return {
      reportId,
      status: updated.status,
      reused: false,
      reportFile: reportFile ? { id: reportFile.id, fileName: reportFile.fileName, objectKey: reportFile.objectKey, fileType: reportFile.fileType, templateVersion: reportFile.templateVersion, fileSize: reportFile.fileSize, createdAt: reportFile.createdAt.toISOString() } : null,
      sourceHash: result.sourceHash,
      generatedHash: result.generatedHash,
      validation,
      reportVersion: updated.reportVersion,
    };
  }

  async listReports(query: { area?: string; status?: string; periodStart?: string; periodEnd?: string }) {
    const where: any = {};
    if (query.area) where.area = query.area;
    if (query.status) where.status = query.status as any;
    return this.prisma.report.findMany({ where, orderBy: { createdAt: 'desc' } });
  }

  async getReport(id: string) {
    const report = await this.prisma.report.findUnique({ where: { id }, include: { reportDevices: false, permitAttachments: true, reportFiles: true, importLogs: false } });
    if (!report) throw new BadRequestException('report not found');
    return report;
  }

  async getFiles(reportId: string) {
    await this.ensureReport(reportId);
    return this.prisma.reportFile.findMany({ where: { reportId }, orderBy: { createdAt: 'desc' } });
  }

  async getFile(reportId: string, fileId: string) {
    await this.ensureReport(reportId);
    const file = await this.prisma.reportFile.findFirst({ where: { id: fileId, reportId } });
    if (!file) throw new BadRequestException('file not found');
    return file;
  }

  async downloadFile(reportId: string, fileId: string): Promise<{ fileName: string; mimeType: string; buffer: Buffer }> {
    const file = await this.getFile(reportId, fileId);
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
    const gotenbergUrl = (process.env.GOTENBERG_URL || 'http://localhost:3000').replace(/\/$/, '');
    const pdfName = fileName.replace(/\.docx$/i, '.pdf');
    try {
      const form = new FormData();
      form.append('files', new Blob([new Uint8Array(buffer)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), fileName);
      const res = await fetch(`${gotenbergUrl}/forms/libreoffice/convert`, { method: 'POST', body: form });
      if (!res.ok) throw new Error(`Gotenberg responded ${res.status}`);
      return { fileName: pdfName, mimeType: 'application/pdf', buffer: Buffer.from(await res.arrayBuffer()) };
    } catch (e: any) {
      throw new BadRequestException({ code: 'PDF_CONVERSION_FAILED', message: 'PDF conversion failed: Gotenberg is unreachable. Check GOTENBERG_URL or download DOCX instead.' });
    }
  }

  private async ensureReport(reportId: string) {
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw new BadRequestException('report not found');
    return report;
  }
}



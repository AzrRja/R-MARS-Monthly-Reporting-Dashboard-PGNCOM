import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthActor } from '../audit/audit-actions';
import { MemoryPreviewStore } from '../audit/preview-store';
import {
  DeviceCsvPreview,
  ExistingDeviceLite,
  analyzeDeviceRecords,
  buildDeviceCsvPreview,
  detectMasterConflicts,
  sha256Bytes,
  validateCsvUpload,
} from './device-csv';
import { isXlsxFilename, parseDeviceXlsx, validateXlsxUpload } from './device-xlsx';

export type DeviceSourceFormat = 'CSV' | 'XLSX';

export type DevicesPreviewResponse = {
  importId: string | null;
  sourceFileName: string;
  sourceFormat: DeviceSourceFormat;
  sourceType: 'DEVICES_CSV' | 'DEVICES_XLSX';
  fileHash: string;
  rowCount: number;
  columns: string[];
  previewRows: DeviceCsvPreview['rows'];
  validation: {
    schemaValid: boolean;
    schema: DeviceCsvPreview['schema'];
    validRows: number;
    invalidRows: number;
    duplicateInFile: number;
    duplicateInDb: number;
    readyToImport: boolean;
  };
  conflicts: DeviceCsvPreview['masterConflicts'];
  domainNotes: string[];
};

export type DevicesImportResponse = {
  importId: string;
  reused: boolean;
  status: string;
  inserted: number;
  skipped: number;
  failed: number;
  conflicts: number;
  sourceHash: string;
};

function storedOrNull(v: string): string | null {
  const t = v.trim();
  if (!t || t === '-') return null;
  return t;
}

@Injectable()
export class DeviceImportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit?: AuditService,
    private readonly previews: MemoryPreviewStore = new MemoryPreviewStore(),
  ) {}

  private async existingDevices(): Promise<ExistingDeviceLite[]> {
    return this.prisma.device.findMany({
      select: {
        id: true,
        aliasRaw: true,
        aliasNormalized: true,
        location: true,
        radioType: true,
        serialNumber: true,
        subscribeNumber: true,
        gsmNumber: true,
        imei1: true,
        imei2: true,
      },
    }) as unknown as ExistingDeviceLite[];
  }

  private detectFormat(originalname: string): DeviceSourceFormat {
    return isXlsxFilename(originalname) ? 'XLSX' : 'CSV';
  }

  private async buildPreview(buffer: Buffer, fileName: string, format: DeviceSourceFormat) {
    const existing = await this.existingDevices();
    if (format === 'XLSX') {
      const parsed = await parseDeviceXlsx(buffer);
      const { schema, rows, conflicts } = analyzeDeviceRecords(parsed.headers, parsed.records, existing, parsed.records.length ? 6 : 6);
      const fileHash = sha256Bytes(buffer);
      const domainNotes = [
        'B04/B05/B06/B13b, SKU/SKUD, P-1, 0000175 gap stay raw/TBD — recorded as DOMAIN_AMBIGUITY notes, never auto-corrected.',
        'Dash ("-") and empty IMEI/GSM values are valid raw data per raw-only contract; storage maps them to NULL (documented, not silent).',
      ];
      return {
        preview: {
          sourceFileName: fileName,
          fileHash,
          rowCount: parsed.records.length,
          columns: parsed.headers,
          schema,
          rows,
          previewRows: rows.slice(0, 20),
          masterConflicts: conflicts,
          domainNotes,
          readyToImport: schema.passed && rows.length > 0 && rows.some((r) => r.valid),
        } as DeviceCsvPreview,
        sheet: parsed.sheet,
      };
    }
    return { preview: buildDeviceCsvPreview(buffer, fileName, existing), sheet: undefined as string | undefined };
  }

  async previewDevices(file: Express.Multer.File, actor?: AuthActor, reqMeta?: { ipAddress?: string; userAgent?: string }): Promise<DevicesPreviewResponse> {
    const format = this.detectFormat(file.originalname);
    let fileName: string;
    try {
      fileName = (format === 'XLSX' ? validateXlsxUpload(file) : validateCsvUpload(file)).fileName;
    } catch (e: any) {
      throw new BadRequestException({ code: e?.code ?? 'FILE_REJECTED', message: e?.message ?? 'File rejected' });
    }
    let built: { preview: DeviceCsvPreview; sheet?: string };
    try {
      built = await this.buildPreview(file.buffer, fileName, format);
    } catch (e: any) {
      throw new BadRequestException({ code: e?.code ?? 'PARSE_FAILED', message: e?.message ?? 'Parse failed' });
    }
    const preview = built.preview;
    const duplicateInFile = preview.rows.filter((r) => r.duplicateInFile).length;
    const duplicateInDb = preview.rows.filter((r) => r.duplicateInDb).length;
    const validRows = preview.rows.filter((r) => r.valid).length;
    let importId: string | null = null;
    if (preview.readyToImport) {
      importId = preview.fileHash.slice(0, 32);
      this.previews.save(importId, { buffer: file.buffer, sourceFileName: fileName, at: Date.now() });
    }
    if (actor) {
      await this.audit?.record({
        actorUserId: actor.userId,
        actorRole: actor.role,
        action: 'IMPORT_PREVIEW',
        entityType: 'ImportPreview',
        entityId: preview.fileHash,
        metadata: { sourceFileName: fileName, fileHash: preview.fileHash, rowCount: preview.rowCount, validRows, schemaValid: preview.schema.passed },
        ipAddress: reqMeta?.ipAddress,
        userAgent: reqMeta?.userAgent,
      });
    }
    return {
      importId,
      sourceFileName: preview.sourceFileName,
      sourceFormat: format,
      sourceType: format === 'XLSX' ? 'DEVICES_XLSX' : 'DEVICES_CSV',
      fileHash: preview.fileHash,
      rowCount: preview.rowCount,
      columns: preview.columns,
      previewRows: preview.previewRows,
      validation: {
        schemaValid: preview.schema.passed,
        schema: preview.schema,
        validRows,
        invalidRows: preview.rows.length - validRows,
        duplicateInFile,
        duplicateInDb,
        readyToImport: preview.readyToImport,
      },
      conflicts: preview.masterConflicts,
      domainNotes: preview.domainNotes,
    };
  }

  async importDevices(file: Express.Multer.File | undefined, importId?: string, actor?: AuthActor, reqMeta?: { ipAddress?: string; userAgent?: string }): Promise<DevicesImportResponse> {
    let buffer: Buffer;
    let sourceFileName: string;
    if (file) {
      const format = this.detectFormat(file.originalname);
      try {
        const validated = format === 'XLSX' ? validateXlsxUpload(file) : validateCsvUpload(file);
        buffer = file.buffer;
        sourceFileName = validated.fileName;
      } catch (e: any) {
        throw new BadRequestException({ code: e?.code ?? 'FILE_REJECTED', message: e?.message ?? 'File rejected' });
      }
    } else if (importId && this.previews.exists(importId)) {
      const cached = this.previews.get(importId)!;
      buffer = cached.buffer;
      sourceFileName = cached.sourceFileName;
    } else {
      throw new BadRequestException({ code: 'IMPORT_FAILED', message: 'file or valid importId is required' });
    }
    const format = this.detectFormat(sourceFileName);
    const fileHash = sha256Bytes(buffer);
    const existingHash = await this.prisma.importLog.findFirst({
      where: { fileHash, status: { in: ['SUCCESS', 'SUCCESS_WITH_CONFLICTS'] } },
      orderBy: { createdAt: 'desc' },
    });
      if (existingHash) {
      if (actor) {
        await this.audit?.record({
          actorUserId: actor.userId,
          actorRole: actor.role,
          action: 'IMPORT_REUSED',
          entityType: 'ImportLog',
          entityId: existingHash.id,
          metadata: { sourceFileName, fileHash, reusedImportId: existingHash.id, result: existingHash.status },
          ipAddress: reqMeta?.ipAddress,
          userAgent: reqMeta?.userAgent,
        });
      }
      return {
        importId: existingHash.id,
        reused: true,
        status: existingHash.status,
        inserted: existingHash.inserted,
        skipped: existingHash.skipped,
        failed: existingHash.failed,
        conflicts: await this.prisma.conflictRecord.count({ where: { importLogId: existingHash.id } }),
        sourceHash: fileHash,
      };
    }
    let preview: DeviceCsvPreview;
    try {
      preview = (await this.buildPreview(buffer, sourceFileName, format)).preview;
    } catch (e: any) {
      throw new BadRequestException({ code: e?.code ?? 'PARSE_FAILED', message: e?.message ?? 'Parse failed' });
    }
    if (!preview.schema.passed) {
      throw new BadRequestException({
        code: 'SCHEMA_INVALID',
        message: `Schema invalid: ${preview.schema.errors.join('; ')}`,
      });
    }
    if (!preview.readyToImport) {
      throw new BadRequestException({ code: 'SCHEMA_INVALID', message: 'No valid rows to import' });
    }
    const validRows = preview.rows.filter((r) => r.valid && !r.duplicateInDb);
    const skippedRows = preview.rows.filter((r) => !r.valid || r.duplicateInDb);
    const existingBefore = await this.existingDevices();
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const importLog = await tx.importLog.create({
          data: {
            reportId: null,
            sourceName: sourceFileName,
            sourceType: format === 'XLSX' ? 'DEVICES_XLSX' : 'DEVICES_CSV',
            fileName: sourceFileName,
            fileHash,
            status: 'IMPORTING',
            inserted: 0,
            updated: 0,
            skipped: 0,
            failed: 0,
          },
        });
        let inserted = 0;
        for (const r of validRows) {
          await tx.device.create({
            data: {
              aliasRaw: r.raw.alias,
              aliasNormalized: r.aliasNormalized,
              location: r.raw.lokasi.trim(),
              radioType: r.raw.radioType.trim(),
              serialNumber: r.raw.serialNumber.trim(),
              subscribeNumber: r.raw.subscribeNumber.trim(),
              gsmNumber: storedOrNull(r.raw.gsmNumber),
              imei1: storedOrNull(r.raw.imei1),
              imei2: storedOrNull(r.raw.imei2),
            },
          });
          inserted++;
        }
        let skipped = 0;
        let failed = 0;
        let conflictCount = 0;
        for (const r of skippedRows) {
          if (r.duplicateInDb || r.errors.some((e) => e.includes('duplicate'))) skipped++;
          else failed++;
        }
        const { conflicts } = detectMasterConflicts(preview.rows, existingBefore);
        for (const r of preview.rows.filter((x) => !x.valid)) {
          await tx.conflictRecord.create({
            data: {
              importLogId: importLog.id,
              fieldName: r.errors.includes('duplicate in file') ? 'FILE_SOURCE_CONFLICT:duplicate-in-file' : 'FILE_SOURCE_CONFLICT:row-validation',
              sourceValue: r.raw.alias || `line ${r.lineNo}`,
              existingValue: null,
              sourceName: sourceFileName,
              normalizedMatch: r.aliasNormalized || null,
            },
          });
          conflictCount++;
        }
        for (const c of conflicts) {
          await tx.conflictRecord.create({
            data: {
              importLogId: importLog.id,
              fieldName: `MASTER_DATA_CONFLICT:${c.code}`,
              sourceValue: c.incomingValue ?? '',
              existingValue: c.existingValue,
              sourceName: sourceFileName,
              normalizedMatch: `sub:${preview.rows.find((r) => r.lineNo === c.lineNo)?.raw.subscribeNumber.trim() ?? ''}|line:${c.lineNo}`,
            },
          });
          conflictCount++;
        }
        const status = failed > 0 || conflictCount > 0 ? 'SUCCESS_WITH_CONFLICTS' : 'SUCCESS';
        await tx.importLog.update({
          where: { id: importLog.id },
          data: { status, inserted, skipped, failed },
        });
        if (actor) {
          await this.audit?.recordTx(tx, {
            actorUserId: actor.userId,
            actorRole: actor.role,
            action: 'IMPORT_EXECUTED',
            entityType: 'ImportLog',
            entityId: importLog.id,
            metadata: { sourceFileName, fileHash, inserted, skipped, failed, conflicts: conflictCount, result: status },
            ipAddress: reqMeta?.ipAddress,
            userAgent: reqMeta?.userAgent,
          });
          if (conflictCount > 0) {
            await this.audit?.recordTx(tx, {
              actorUserId: actor.userId,
              actorRole: actor.role,
              action: 'CONFLICT_DETECTED',
              entityType: 'ImportLog',
              entityId: importLog.id,
              metadata: { sourceFileName, fileHash, conflicts: conflictCount, result: status },
              ipAddress: reqMeta?.ipAddress,
              userAgent: reqMeta?.userAgent,
            });
          }
        }
        return { importLogId: importLog.id, status, inserted, skipped, failed, conflicts: conflictCount };
      });
      if (importId) this.previews.delete(importId);
      return {
        importId: result.importLogId,
        reused: false,
        status: result.status,
        inserted: result.inserted,
        skipped: result.skipped,
        failed: result.failed,
        conflicts: result.conflicts,
        sourceHash: fileHash,
      };
    } catch (e: any) {
      if (e?.status === 400) throw e;
      if (e?.code === 'SCHEMA_INVALID' || e?.code === 'FILE_REJECTED' || e?.code === 'PARSE_FAILED') {
        throw new BadRequestException({ code: e.code, message: e.message });
      }
      throw new BadRequestException({ code: 'IMPORT_FAILED', message: 'Import transaction failed and was rolled back' });
    }
  }

  async listImports() {
    return this.prisma.importLog.findMany({ include: { conflictRecords: true }, orderBy: { createdAt: 'desc' } });
  }

  async getImport(id: string) {
    const rec = await this.prisma.importLog.findUnique({ where: { id }, include: { conflictRecords: true } });
    if (!rec) throw new BadRequestException({ code: 'VALIDATION_FAILURE', message: 'import not found' });
    return rec;
  }

  async getConflicts(id: string, user?: { role: string; allowedAreas?: string[] }) {
    const imp = await this.getImport(id);
    if (user && user.role !== 'ADMIN') {
      const areas = user.allowedAreas ?? [];
      if (areas.length === 0) return [];
      if (imp.reportId) {
        const report = await this.prisma.report.findUnique({ where: { id: imp.reportId }, select: { area: true } });
        if (!report || !areas.some(a => a.toUpperCase() === report.area.toUpperCase())) return [];
      } else {
        return [];
      }
    }
    return this.prisma.conflictRecord.findMany({ where: { importLogId: id }, orderBy: { createdAt: 'asc' } });
  }
}

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LocalFileStorage } from '../storage/file-storage';
import { PERMIT_MAX_BYTES, PERMIT_MIME_ALLOW, detectPermitKind, PERMIT_KIND_MIME, PERMIT_KIND_EXT } from './permit.util';
import { optimizeEvidenceImage } from '../report-data/evidence.util';

export interface PermitAttachmentView {
  id: string;
  reportId: string;
  fileName: string;
  mimeType: string;
  fileSize: number | null;
  uploadedBy: string | null;
  createdAt: Date;
}

/** Strip the storage `objectKey` so absolute filesystem paths never leave the API. */
function toView(row: any): PermitAttachmentView {
  return {
    id: row.id,
    reportId: row.reportId,
    fileName: row.fileName,
    mimeType: row.mimeType,
    fileSize: row.fileSize ?? null,
    uploadedBy: row.uploadedBy ?? null,
    createdAt: row.createdAt,
  };
}

@Injectable()
export class AttachmentsService {
  constructor(private readonly prisma: PrismaService, private readonly storage: LocalFileStorage) {}

  /**
   * Persist an uploaded permit attachment: validates the bytes, stores them via
   * the configured storage root, then records metadata. The storage key is
   * generated server-side — never accepted from the client.
   */
  async createPermit(reportId: string, file: Express.Multer.File, uploadedBy?: string | null): Promise<PermitAttachmentView> {
    if (!reportId || typeof reportId !== 'string' || !reportId.trim()) {
      throw new BadRequestException({ code: 'INVALID_REPORT', message: 'reportId is required' });
    }
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw new NotFoundException({ code: 'REPORT_NOT_FOUND', message: 'report not found' });

    if (!file?.buffer || file.size === 0) {
      throw new BadRequestException({ code: 'FILE_REJECTED', message: 'permit file is required' });
    }
    if (file.size > PERMIT_MAX_BYTES) {
      throw new BadRequestException({ code: 'FILE_TOO_LARGE', message: 'permit file max 10MB' });
    }
    // Trust the file signature, not the client MIME/extension.
    const kind = detectPermitKind(file.buffer);
    if (!kind) {
      throw new BadRequestException({ code: 'INVALID_FILE', message: 'file signature is not PDF/PNG/JPEG — content rejected' });
    }
    const mimeType = PERMIT_KIND_MIME[kind];
    if (!(PERMIT_MIME_ALLOW as readonly string[]).includes(mimeType)) {
      throw new BadRequestException({ code: 'UNSUPPORTED_MIME', message: 'permit must be application/pdf, image/jpeg, or image/png' });
    }

    let bytesToSave = file.buffer;
    let finalMimeType = mimeType;
    let finalExt = PERMIT_KIND_EXT[kind];

    if (kind === 'png' || kind === 'jpeg') {
      const opt = await optimizeEvidenceImage(file.buffer);
      bytesToSave = opt.buffer;
      finalMimeType = opt.mimeType;
      finalExt = opt.format === 'png' ? 'png' : 'jpg';
    }

    const safeBase = (file.originalname || 'permit').split(/[/\\]/).pop()!.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 100) || 'permit';
    // Server-generated key. `safeJoin` in LocalFileStorage additionally blocks
    // any traversal, so even a hostile reportId cannot escape the storage root.
    const objectKey = `permits/${reportId}/${Date.now()}-${safeBase}.${finalExt}`;

    const storedPath = await this.storage.save(objectKey, bytesToSave);

    try {
      const row = await this.prisma.permitAttachment.create({
        data: {
          reportId,
          fileName: safeBase,
          objectKey: storedPath,
          mimeType: finalMimeType,
          fileSize: bytesToSave.length,
          uploadedBy: uploadedBy ?? null,
        },
      });
      return toView(row);
    } catch (e) {
      // DB write failed after bytes were persisted — compensate by removing the
      // just-written object so we do not leave an orphaned file. Best-effort:
      // the key is unique to this request, so no other record can reference it.
      try { await this.storage.delete(storedPath); } catch { /* orphan bytes best-effort */ }
      throw e;
    }
  }

  async findByReport(reportId: string): Promise<PermitAttachmentView[]> {
    const rows = await this.prisma.permitAttachment.findMany({ where: { reportId }, orderBy: { createdAt: 'desc' } });
    return rows.map(toView);
  }

  /** Read the stored bytes for one permit attachment, scoped to its report. */
  async download(reportId: string, id: string): Promise<{ fileName: string; mimeType: string; buffer: Buffer }> {
    const row = await this.prisma.permitAttachment.findUnique({ where: { id } });
    if (!row || row.reportId !== reportId) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'permit attachment not found' });
    }
    let buffer: Buffer;
    try {
      buffer = await this.storage.read(row.objectKey);
    } catch {
      throw new NotFoundException({ code: 'FILE_NOT_FOUND', message: 'permit file is missing on storage' });
    }
    return { fileName: row.fileName, mimeType: row.mimeType, buffer };
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const row = await this.prisma.permitAttachment.findUnique({ where: { id } });
    if (!row) throw new NotFoundException({ code: 'NOT_FOUND', message: 'permit attachment not found' });
    // Remove the DB row first, then best-effort delete bytes. Deleting bytes of a
    // row we no longer own would risk touching another record's file.
    await this.prisma.permitAttachment.delete({ where: { id } });
    try { await this.storage.delete(row.objectKey); } catch { /* bytes best-effort */ }
    return { deleted: true, id };
  }
}

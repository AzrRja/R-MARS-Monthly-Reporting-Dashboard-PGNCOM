import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { LocalFileStorage } from '../storage/file-storage';
import type { PermitPayload } from './permit.service';

export type ArtifactReport = {
  id: string;
  area: string;
  periodStart: Date;
  periodEnd: Date;
  reportVersion: number;
};

export type ArtifactFile = {
  outPath: string;
  fileName: string;
  generatedHash: string;
};

export type ArtifactMetadata = {
  fileName: string;
  objectKey: string;
  fileSize: number;
  templateVersion: string;
};

export type EvidenceSlotRow = {
  aliasRaw: string;
  battery: (Buffer | null)[];
  wlan: (Buffer | null)[];
  gsm: (Buffer | null)[];
};

/**
 * Storage boundary for DOCX report artifacts and their binary attachments.
 *
 * The generator orchestrates OOXML work; this service owns everything that
 * touches the filesystem or the attachment tables:
 *  - output naming and directory (identical to the previous inline logic),
 *  - atomic publication through LocalFileStorage,
 *  - content hash of the published bytes,
 *  - `report_files` metadata rows,
 *  - evidence/permit object reads.
 *
 * Metadata is recorded by the caller only after structural/fidelity validation
 * passes, preserving the existing "no row for an invalid artifact" invariant.
 */
@Injectable()
export class ReportArtifactStore {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: LocalFileStorage,
  ) {}

  /**
   * Artifact file name. Kept byte-for-byte compatible with the previous
   * generator logic: `R-MARS_REGION-I_<area>_<start>_<end>_v<version>.docx`.
   */
  fileNameFor(report: ArtifactReport): string {
    const safeArea = report.area.replace(/[^A-Za-z0-9]/g, '-');
    const startStr = this.shortDate(report.periodStart);
    const endStr = this.shortDate(report.periodEnd);
    return `R-MARS_REGION-I_${safeArea}_${startStr}_${endStr}_v${report.reportVersion}.docx`;
  }

  /** Atomically publish the DOCX and return its final path, name and hash. */
  async writeArtifact(report: ArtifactReport, bytes: Buffer): Promise<ArtifactFile> {
    const fileName = this.fileNameFor(report);
    const outPath = await this.storage.save(fileName, bytes);
    const generatedHash = createHash('sha256').update(bytes).digest('hex');
    return { outPath, fileName, generatedHash };
  }

  /** Persist `report_files` metadata. Returns the created row id. */
  async recordMetadata(reportId: string, meta: ArtifactMetadata): Promise<string> {
    const created = await this.prisma.reportFile.create({
      data: {
        reportId,
        fileType: 'DOCX',
        fileName: meta.fileName,
        objectKey: meta.objectKey,
        templateVersion: meta.templateVersion,
        fileSize: meta.fileSize,
      },
    });
    return created.id;
  }

  /** Delete a staged artifact that failed validation. Path traversal protection applies. */
  async deleteArtifact(objectKey: string): Promise<void> {
    await this.storage.delete(objectKey);
  }

  /**
   * Read evidence bytes for every snapshot device, grouped by device and by
   * slot (0/1). Missing bytes leave that slot empty; an unavailable evidence
   * table yields no rows, matching the previous generator behaviour.
   */
  async readEvidenceSlots(
    reportId: string,
    devices: { id: string; aliasRaw: string }[],
  ): Promise<EvidenceSlotRow[]> {
    let records: EvidenceRecord[] = [];
    try {
      records = await this.prisma.reportEvidence.findMany({ where: { reportId } });
    } catch {
      return [];
    }

    const rows: EvidenceSlotRow[] = [];
    for (const device of devices) {
      const row: EvidenceSlotRow = {
        aliasRaw: device.aliasRaw,
        battery: [null, null],
        wlan: [null, null],
        gsm: [null, null],
      };
      for (const rec of records.filter((r) => r.reportDeviceId === device.id)) {
        try {
          const bytes = await this.storage.read(rec.objectKey);
          const slot = rec.slotIndex === 1 ? 1 : 0;
          if (rec.evidenceType === 'BATTERY') row.battery[slot] = bytes;
          else if (rec.evidenceType === 'WLAN') row.wlan[slot] = bytes;
          else if (rec.evidenceType === 'GSM') row.gsm[slot] = bytes;
        } catch {
          /* missing bytes = cell left blank */
        }
      }
      rows.push(row);
    }
    return rows;
  }

  /**
   * Read uploaded permit attachments newest-first. Missing bytes are skipped,
   * and an unavailable table yields no permits (template permit is stripped).
   */
  async readPermits(reportId: string): Promise<PermitPayload[]> {
    let records: PermitRecord[] = [];
    try {
      records = await this.prisma.permitAttachment.findMany({
        where: { reportId },
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      return [];
    }

    const payloads: PermitPayload[] = [];
    for (const rec of records) {
      try {
        payloads.push({
          fileName: rec.fileName,
          mimeType: rec.mimeType,
          bytes: await this.storage.read(rec.objectKey),
        });
      } catch {
        /* missing bytes = treated as no permit */
      }
    }
    return payloads;
  }

  private shortDate(date: Date): string {
    return date
      .toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
      .replace(/\s+/g, '-');
  }
}

type EvidenceRecord = {
  reportDeviceId: string;
  evidenceType: string;
  slotIndex: number | null;
  objectKey: string;
};

type PermitRecord = {
  fileName: string;
  mimeType: string;
  objectKey: string;
};

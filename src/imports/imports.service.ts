import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ImportsService {
  constructor(private readonly prisma: PrismaService) {}
  createLog(data: { reportId?: string | null; sourceName: string; sourceType: string; fileName?: string | null; fileHash?: string | null; inserted?: number; updated?: number; skipped?: number; failed?: number; status?: string; }) {
    return this.prisma.importLog.create({ data: {
      reportId: data.reportId ?? null,
      sourceName: data.sourceName,
      sourceType: data.sourceType,
      fileName: data.fileName ?? null,
      fileHash: data.fileHash ?? null,
      status: data.status ?? 'PENDING',
      inserted: data.inserted ?? 0,
      updated: data.updated ?? 0,
      skipped: data.skipped ?? 0,
      failed: data.failed ?? 0,
    }});
  }
  findAll(user?: { role: string; allowedAreas?: string[] }) {
    if (user && user.role !== 'ADMIN') {
      const areas = user.allowedAreas ?? [];
      if (areas.length === 0) return Promise.resolve([]);
      return this.prisma.importLog.findMany({
        where: { report: { area: { in: areas, mode: 'insensitive' } } },
        include: { conflictRecords: true },
        orderBy: { createdAt: 'desc' },
      });
    }
    return this.prisma.importLog.findMany({ include: { conflictRecords: true }, orderBy: { createdAt: 'desc' } });
  }
  async findOne(id: string, user?: { role: string; allowedAreas?: string[] }) {
    const log = await this.prisma.importLog.findUnique({ where: { id }, include: { conflictRecords: true, report: { select: { area: true } } } });
    if (!log) throw new NotFoundException('Import log not found');
    if (user && user.role !== 'ADMIN') {
      const areas = user.allowedAreas ?? [];
      const reportArea = log.report?.area;
      if (!reportArea || !areas.some(a => a.toUpperCase() === reportArea.toUpperCase())) {
        throw new NotFoundException('Import log not found');
      }
    }
    const { report: _, ...rest } = log as any;
    return rest;
  }
  addConflict(importLogId: string, data: { fieldName: string; sourceValue: string; existingValue?: string | null; sourceName?: string | null; normalizedMatch?: string | null; }) {
    return this.prisma.conflictRecord.create({ data: { importLogId, fieldName: data.fieldName, sourceValue: data.sourceValue, existingValue: data.existingValue ?? null, sourceName: data.sourceName ?? null, normalizedMatch: data.normalizedMatch ?? null } });
  }
  resolveConflict(id: string, decidedBy: string) {
    return this.prisma.conflictRecord.update({ where: { id }, data: { resolution: 'RESOLVED', decidedBy, decidedAt: new Date() } });
  }
}

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const FILE_PUBLIC_FIELDS = { id: true, reportId: true, fileType: true, fileName: true, templateVersion: true, fileSize: true, createdAt: true } as const;

@Injectable()
export class ReportFilesService {
  constructor(private readonly prisma: PrismaService) {}
  create(data: { reportId: string; fileType: string; fileName: string; objectKey: string; templateVersion: string; fileSize?: number | null; }) {
    return this.prisma.reportFile.create({ data: { reportId: data.reportId, fileType: data.fileType, fileName: data.fileName, objectKey: data.objectKey, templateVersion: data.templateVersion, fileSize: data.fileSize ?? null }, select: FILE_PUBLIC_FIELDS });
  }
  findByReport(reportId: string) { return this.prisma.reportFile.findMany({ where: { reportId }, orderBy: { createdAt: 'desc' }, select: FILE_PUBLIC_FIELDS }); }
}

import { Controller, ForbiddenException, Get, Param, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AreaGuard } from '../devices/area.guard';
import { PrismaService } from '../prisma/prisma.service';
import { LocalFileStorage } from '../storage/file-storage';

@UseGuards(JwtAuthGuard, RolesGuard, AreaGuard)
@Controller('reports')
export class ReportEvidenceController {
  constructor(private readonly prisma: PrismaService, private readonly storage: LocalFileStorage) {}

  @Get(':reportId/evidence/:evidenceId/file')
  @Roles('ADMIN', 'PIC', 'VIEWER')
  async file(@Param('reportId') reportId: string, @Param('evidenceId') evidenceId: string, @Req() req: any, @Res() res: Response) {
    const rec = await this.prisma.reportEvidence.findUnique({ where: { id: evidenceId } });
    if (!rec || rec.reportId !== reportId) {
      res.status(404).json({ statusCode: 404, code: 'NOT_FOUND', message: 'evidence not found' });
      return;
    }
    if (req.user.role !== 'ADMIN') {
      const report = await this.prisma.report.findUnique({ where: { id: reportId }, select: { area: true } });
      const areas: string[] = req.user.allowedAreas ?? [];
      if (!report || !areas.some(a => a.toUpperCase() === report.area.toUpperCase())) {
        throw new ForbiddenException({ code: 'AREA_ACCESS_DENIED', message: 'access denied' });
      }
    }
    try {
      const buffer = await this.storage.read(rec.objectKey);
      res.set({ 'Content-Type': rec.mimeType, 'Content-Length': buffer.length, 'Cache-Control': 'private, max-age=3600' });
      res.send(buffer);
    } catch {
      res.status(404).json({ statusCode: 404, code: 'FILE_NOT_FOUND', message: 'evidence file is missing on storage' });
    }
  }
}

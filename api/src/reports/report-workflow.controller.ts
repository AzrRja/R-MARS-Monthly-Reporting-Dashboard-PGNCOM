import { Controller, ForbiddenException, Get, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AreaGuard } from '../devices/area.guard';
import { ReportWorkflowService } from './report-workflow.service';
import { actorFromRequest, requestMeta } from '../audit/audit-actions';
import { THROTTLE_GENERATE_LIMIT, THROTTLE_TTL, THROTTLE_VALIDATE_LIMIT } from '../common/throttle.config';
import { PrismaService } from '../prisma/prisma.service';

@UseGuards(JwtAuthGuard, RolesGuard, AreaGuard)
@Controller('reports')
export class ReportWorkflowController {
  constructor(private readonly workflow: ReportWorkflowService, private readonly prisma: PrismaService) {}

  private async assertArea(id: string, user: any) {
    if (user.role === 'ADMIN') return;
    const report = await this.prisma.report.findUnique({ where: { id }, select: { area: true } });
    const areas: string[] = user.allowedAreas ?? [];
    if (!report || !areas.some(a => a.toUpperCase() === report.area.toUpperCase())) {
      throw new ForbiddenException({ code: 'AREA_ACCESS_DENIED', message: 'access denied' });
    }
  }

  @Post(':id/validate')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: THROTTLE_VALIDATE_LIMIT, ttl: THROTTLE_TTL } })
  async validate(@Param('id') id: string, @Req() req: any) {
    await this.assertArea(id, req.user);
    const actor = actorFromRequest(req);
    return this.workflow.validateReport(id, { userId: actor.userId, role: actor.role, username: actor.username }, requestMeta(req));
  }

  @Post(':id/generate')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: THROTTLE_GENERATE_LIMIT, ttl: THROTTLE_TTL } })
  async generate(@Param('id') id: string, @Req() req: any) {
    await this.assertArea(id, req.user);
    const actor = actorFromRequest(req);
    return this.workflow.generateReport(id, { userId: actor.userId, role: actor.role, username: actor.username }, requestMeta(req));
  }

  @Get(':id/files')
  @Roles('ADMIN', 'PIC', 'VIEWER')
  async files(@Param('id') id: string, @Req() req: any) {
    await this.assertArea(id, req.user);
    return this.workflow.getFiles(id);
  }

  @Get(':id/files/:fileId')
  @Roles('ADMIN', 'PIC', 'VIEWER')
  async fileOne(@Param('id') id: string, @Param('fileId') fileId: string, @Req() req: any) {
    await this.assertArea(id, req.user);
    return this.workflow.getFile(id, fileId);
  }

  @Get(':id/files/:fileId/download')
  @Roles('ADMIN', 'PIC', 'VIEWER')
  async download(@Param('id') id: string, @Param('fileId') fileId: string, @Req() req: any, @Res() res: Response) {
    await this.assertArea(id, req.user);
    const { fileName, mimeType, buffer } = await this.workflow.downloadFile(id, fileId);
    res.set({ 'Content-Type': mimeType, 'Content-Disposition': `attachment; filename="${fileName}"`, 'Content-Length': buffer.length });
    res.send(buffer);
  }

  @Get(':id/files/:fileId/pdf')
  @Roles('ADMIN', 'PIC', 'VIEWER')
  async downloadPdf(@Param('id') id: string, @Param('fileId') fileId: string, @Req() req: any, @Res() res: Response) {
    await this.assertArea(id, req.user);
    const { fileName, mimeType, buffer } = await this.workflow.downloadPdf(id, fileId);
    res.set({ 'Content-Type': mimeType, 'Content-Disposition': `attachment; filename="${fileName}"`, 'Content-Length': buffer.length });
    res.send(buffer);
  }

  @Get(':id/files/:fileId/preview')
  @Roles('ADMIN', 'PIC', 'VIEWER')
  async preview(@Param('id') id: string, @Param('fileId') fileId: string, @Req() req: any, @Res() res: Response) {
    await this.assertArea(id, req.user);
    const { fileName, mimeType, buffer } = await this.workflow.getFilePreview(id, fileId);
    res.set({ 'Content-Type': mimeType, 'Content-Disposition': `inline; filename="${fileName}"`, 'Content-Length': buffer.length });
    res.send(buffer);
  }
}

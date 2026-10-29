import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Param, Post, Query, Req, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Response } from 'express';
import { AttachmentsService } from './attachments.service';
import { UploadPermitAttachmentDto } from './dto/upload-permit-attachment.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AreaGuard } from '../devices/area.guard';
import { actorFromRequest } from '../audit/audit-actions';
import { PERMIT_MAX_BYTES, PERMIT_MIME_ALLOW } from './permit.util';
import { PrismaService } from '../prisma/prisma.service';

// Accept only PDF/PNG/JPEG at the transport layer; content is re-verified by
// signature inside the service. Size is capped here and again in the service.
const permitUpload = () =>
  UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: PERMIT_MAX_BYTES, files: 1 },
      fileFilter: (_req, file, cb) => {
        if (!(PERMIT_MIME_ALLOW as readonly string[]).includes(file.mimetype)) {
          return cb(new BadRequestException({ code: 'UNSUPPORTED_MIME', message: 'permit must be application/pdf, image/jpeg, or image/png' }) as any, false);
        }
        cb(null, true);
      },
    }),
  );

@UseGuards(JwtAuthGuard, RolesGuard, AreaGuard)
@Controller('attachments')
export class AttachmentsController {
  constructor(private readonly svc: AttachmentsService, private readonly prisma: PrismaService) {}

  private async assertArea(reportId: string, user: any) {
    if (user.role === 'ADMIN') return;
    const report = await this.prisma.report.findUnique({ where: { id: reportId }, select: { area: true } });
    const areas: string[] = user.allowedAreas ?? [];
    if (!report || !areas.some(a => a.toUpperCase() === report.area.toUpperCase())) {
      throw new ForbiddenException({ code: 'AREA_ACCESS_DENIED', message: 'access denied' });
    }
  }

  @Post('permit')
  @Roles('ADMIN')
  @permitUpload()
  createPermit(
    @Body() dto: UploadPermitAttachmentDto,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any,
  ) {
    if (!file) throw new BadRequestException({ code: 'FILE_REJECTED', message: 'file field "file" is required' });
    const actor = actorFromRequest(req);
    return this.svc.createPermit(dto.reportId, file, actor.userId);
  }

  @Get('permit') @Roles('ADMIN', 'PIC', 'VIEWER')
  async findByReport(@Query('reportId') reportId: string, @Req() req: any) {
    await this.assertArea(reportId, req.user);
    return this.svc.findByReport(reportId);
  }

  @Get('permit/:id/file') @Roles('ADMIN', 'PIC', 'VIEWER')
  async download(@Param('id') id: string, @Query('reportId') reportId: string, @Req() req: any, @Res() res: Response) {
    await this.assertArea(reportId, req.user);
    const { fileName, mimeType, buffer } = await this.svc.download(reportId, id);
    res.set({
      'Content-Type': mimeType,
      'Content-Length': buffer.length,
      'Content-Disposition': `attachment; filename="${fileName.replace(/["\\]/g, '_')}"`,
      'Cache-Control': 'private, max-age=3600',
    });
    res.send(buffer);
  }

  @Delete('permit/:id') @Roles('ADMIN') remove(@Param('id') id: string) { return this.svc.remove(id); }
}

import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Param, Patch, Post, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AreaGuard } from '../devices/area.guard';
import { actorFromRequest, requestMeta } from '../audit/audit-actions';
import { THROTTLE_TTL } from '../common/throttle.config';
import { ReportDataService } from './report-data.service';
import { ScheduleEntryDto, CallDurationDto, DeviceManagementDto, InspectionDto, CorrectiveDto, ScheduleLinkDto, BatchDeviceManagementDto, BatchInspectionDto, SectionNoteDto } from './dto/section-data.dto';
import { EVIDENCE_MAX_BYTES } from './evidence.util';
import { PrismaService } from '../prisma/prisma.service';

const evidenceUpload = () =>
  UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: EVIDENCE_MAX_BYTES, files: 1 },
      fileFilter: (_req, file, cb) => {
        if (!['image/png', 'image/jpeg'].includes(file.mimetype)) {
          return cb(new BadRequestException({ code: 'UNSUPPORTED_MIME', message: 'only image/png and image/jpeg are supported' }) as any, false);
        }
        cb(null, true);
      },
    }),
  );

function ctx(req: any) {
  const actor = actorFromRequest(req);
  return { actor: { userId: actor.userId, role: actor.role, username: actor.username }, meta: requestMeta(req) };
}

@UseGuards(JwtAuthGuard, RolesGuard, AreaGuard)
@Controller('reports/:reportId/sections')
export class ReportDataController {
  constructor(private readonly data: ReportDataService, private readonly prisma: PrismaService) {}

  private async assertReportAreaAccess(reportId: string, user: { role: string; allowedAreas?: string[] }) {
    if (user.role === 'ADMIN') return;
    const report = await this.prisma.report.findUnique({ where: { id: reportId }, select: { area: true } });
    if (!report) throw new ForbiddenException('Report not found');
    if (!user.allowedAreas?.length || !user.allowedAreas.some(a => a.toUpperCase() === String(report.area || '').toUpperCase())) {
      throw new ForbiddenException({ code: 'AREA_ACCESS_DENIED', message: 'No access to this report area' });
    }
  }

  @Get()
  @Roles('ADMIN', 'PIC', 'VIEWER')
  async all(@Param('reportId') reportId: string, @Req() req: any) {
    await this.assertReportAreaAccess(reportId, req.user);
    return this.data.sectionData(reportId);
  }

  @Get('notes')
  @Roles('ADMIN', 'PIC', 'VIEWER')
  async getNotes(@Param('reportId') reportId: string, @Req() req: any) {
    await this.assertReportAreaAccess(reportId, req.user);
    return this.data.getSectionNotes(reportId);
  }

  @Patch('notes')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 60, ttl: THROTTLE_TTL } })
  async updateNotes(
    @Param('reportId') reportId: string,
    @Body() dto: SectionNoteDto,
    @Req() req: any,
  ) {
    await this.assertReportAreaAccess(reportId, req.user);
    const { actor, meta } = ctx(req);
    if (dto.notes) {
      return this.data.saveAllSectionNotes(reportId, dto.notes, actor, meta);
    }
    if (!dto.sectionKey) {
      throw new BadRequestException({ code: 'INVALID_SECTION_KEY', message: 'sectionKey or notes is required' });
    }
    return this.data.saveSectionNote(reportId, dto.sectionKey, dto.note ?? '', actor, meta);
  }

  @Post('pull-previous')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 10, ttl: THROTTLE_TTL } })
  async pullPrevious(@Param('reportId') reportId: string, @Req() req: any) {
    await this.assertReportAreaAccess(reportId, req.user);
    const { actor, meta } = ctx(req);
    return this.data.pullPreviousPeriodData(reportId, actor, meta);
  }

  @Patch('2.1/:reportDeviceId')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 60, ttl: THROTTLE_TTL } })
  async schedule(@Param('reportId') reportId: string, @Param('reportDeviceId') reportDeviceId: string, @Body() dto: ScheduleEntryDto, @Req() req: any) {
    await this.assertReportAreaAccess(reportId, req.user);
    const { actor, meta } = ctx(req);
    return this.data.upsertSchedule(reportId, reportDeviceId, dto, actor, meta);
  }

  @Patch('2.2/:reportDeviceId')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 60, ttl: THROTTLE_TTL } })
  async duration(@Param('reportId') reportId: string, @Param('reportDeviceId') reportDeviceId: string, @Body() dto: CallDurationDto, @Req() req: any) {
    await this.assertReportAreaAccess(reportId, req.user);
    const { actor, meta } = ctx(req);
    return this.data.upsertCallDuration(reportId, reportDeviceId, dto, actor, meta);
  }

  @Patch('2.3/batch')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 60, ttl: THROTTLE_TTL } })
  async batchManagement(@Param('reportId') reportId: string, @Body() dto: BatchDeviceManagementDto, @Req() req: any) {
    await this.assertReportAreaAccess(reportId, req.user);
    const { actor, meta } = ctx(req);
    return this.data.batchUpsertDeviceManagement(reportId, dto.items as any, actor, meta);
  }

  @Patch('2.3/:reportDeviceId')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 60, ttl: THROTTLE_TTL } })
  async management(@Param('reportId') reportId: string, @Param('reportDeviceId') reportDeviceId: string, @Body() dto: DeviceManagementDto, @Req() req: any) {
    await this.assertReportAreaAccess(reportId, req.user);
    const { actor, meta } = ctx(req);
    return this.data.upsertDeviceManagement(reportId, reportDeviceId, { ...(dto as Record<string, string | null | undefined>) }, actor, meta);
  }

  @Post('2.4/set-all-ok')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 30, ttl: THROTTLE_TTL } })
  async setAllInspectionOk(@Param('reportId') reportId: string, @Req() req: any) {
    await this.assertReportAreaAccess(reportId, req.user);
    const { actor, meta } = ctx(req);
    return this.data.setAllInspectionOk(reportId, actor, meta);
  }

  @Patch('2.4/batch')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 60, ttl: THROTTLE_TTL } })
  async batchInspection(@Param('reportId') reportId: string, @Body() dto: BatchInspectionDto, @Req() req: any) {
    await this.assertReportAreaAccess(reportId, req.user);
    const { actor, meta } = ctx(req);
    return this.data.batchUpsertInspection(reportId, dto.items, actor, meta);
  }

  @Patch('2.4/:reportDeviceId')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 60, ttl: THROTTLE_TTL } })
  async inspection(@Param('reportId') reportId: string, @Param('reportDeviceId') reportDeviceId: string, @Body() dto: InspectionDto, @Req() req: any) {
    await this.assertReportAreaAccess(reportId, req.user);
    const { actor, meta } = ctx(req);
    return this.data.upsertInspection(reportId, reportDeviceId, dto, actor, meta);
  }

  @Post('2.5')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 60, ttl: THROTTLE_TTL } })
  async correctiveCreate(@Param('reportId') reportId: string, @Body() dto: CorrectiveDto, @Req() req: any) {
    await this.assertReportAreaAccess(reportId, req.user);
    const { actor, meta } = ctx(req);
    return this.data.createCorrective(reportId, dto, actor, meta);
  }

  @Delete('2.5/:entryId')
  @Roles('ADMIN', 'PIC')
  async correctiveDelete(@Param('reportId') reportId: string, @Param('entryId') entryId: string, @Req() req: any) {
    await this.assertReportAreaAccess(reportId, req.user);
    const { actor, meta } = ctx(req);
    return this.data.deleteCorrective(reportId, entryId, actor, meta);
  }

  @Patch('2.6')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 60, ttl: THROTTLE_TTL } })
  async scheduleLink(@Param('reportId') reportId: string, @Body() dto: ScheduleLinkDto, @Req() req: any) {
    await this.assertReportAreaAccess(reportId, req.user);
    const { actor, meta } = ctx(req);
    return this.data.upsertScheduleLink(reportId, dto, actor, meta);
  }

  @Post('2.7/:reportDeviceId/evidence')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 120, ttl: THROTTLE_TTL } })
  @evidenceUpload()
  async uploadEvidence(
    @Param('reportId') reportId: string,
    @Param('reportDeviceId') reportDeviceId: string,
    @Body() body: { evidenceType: string; slotIndex?: string | number },
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any,
  ) {
    await this.assertReportAreaAccess(reportId, req.user);
    if (!file) throw new BadRequestException({ code: 'FILE_REJECTED', message: 'image file field "file" is required' });
    if (!body?.evidenceType) throw new BadRequestException({ code: 'INVALID_EVIDENCE_TYPE', message: 'evidenceType is required' });
    const rawSlot = body.slotIndex;
    const slotIndex = rawSlot === undefined || rawSlot === null || rawSlot === '' ? 0 : Number(rawSlot);
    if (!Number.isInteger(slotIndex) || (slotIndex !== 0 && slotIndex !== 1)) {
      throw new BadRequestException({ code: 'INVALID_SLOT_INDEX', message: 'slotIndex must be 0 or 1' });
    }
    const { actor, meta } = ctx(req);
    return this.data.uploadEvidence(reportId, reportDeviceId, body.evidenceType, slotIndex, file, actor, meta);
  }

  @Delete('2.7/evidence/:evidenceId')
  @Roles('ADMIN', 'PIC')
  async deleteEvidence(@Param('reportId') reportId: string, @Param('evidenceId') evidenceId: string, @Req() req: any) {
    await this.assertReportAreaAccess(reportId, req.user);
    const { actor, meta } = ctx(req);
    return this.data.deleteEvidence(reportId, evidenceId, actor, meta);
  }
}

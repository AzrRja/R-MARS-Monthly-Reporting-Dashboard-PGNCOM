import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { actorFromRequest, requestMeta } from '../audit/audit-actions';
import { THROTTLE_TTL } from '../common/throttle.config';
import { ReportDataService } from './report-data.service';
import { ScheduleEntryDto, CallDurationDto, DeviceManagementDto, InspectionDto, CorrectiveDto, ScheduleLinkDto } from './dto/section-data.dto';
import { EVIDENCE_MAX_BYTES } from './evidence.util';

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

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reports/:reportId/sections')
export class ReportDataController {
  constructor(private readonly data: ReportDataService) {}

  @Get()
  @Roles('ADMIN', 'PIC', 'VIEWER')
  all(@Param('reportId') reportId: string) {
    return this.data.sectionData(reportId);
  }

  @Patch('2.1/:reportDeviceId')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 60, ttl: THROTTLE_TTL } })
  schedule(@Param('reportId') reportId: string, @Param('reportDeviceId') reportDeviceId: string, @Body() dto: ScheduleEntryDto, @Req() req: any) {
    const { actor, meta } = ctx(req);
    return this.data.upsertSchedule(reportId, reportDeviceId, dto, actor, meta);
  }

  @Patch('2.2/:reportDeviceId')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 60, ttl: THROTTLE_TTL } })
  duration(@Param('reportId') reportId: string, @Param('reportDeviceId') reportDeviceId: string, @Body() dto: CallDurationDto, @Req() req: any) {
    const { actor, meta } = ctx(req);
    return this.data.upsertCallDuration(reportId, reportDeviceId, dto, actor, meta);
  }

  @Patch('2.3/:reportDeviceId')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 60, ttl: THROTTLE_TTL } })
  management(@Param('reportId') reportId: string, @Param('reportDeviceId') reportDeviceId: string, @Body() dto: DeviceManagementDto, @Req() req: any) {
    const { actor, meta } = ctx(req);
    return this.data.upsertDeviceManagement(reportId, reportDeviceId, { ...(dto as Record<string, string | null | undefined>) }, actor, meta);
  }

  @Patch('2.4/:reportDeviceId')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 60, ttl: THROTTLE_TTL } })
  inspection(@Param('reportId') reportId: string, @Param('reportDeviceId') reportDeviceId: string, @Body() dto: InspectionDto, @Req() req: any) {
    const { actor, meta } = ctx(req);
    return this.data.upsertInspection(reportId, reportDeviceId, dto, actor, meta);
  }

  @Post('2.5')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 60, ttl: THROTTLE_TTL } })
  correctiveCreate(@Param('reportId') reportId: string, @Body() dto: CorrectiveDto, @Req() req: any) {
    const { actor, meta } = ctx(req);
    return this.data.createCorrective(reportId, dto, actor, meta);
  }

  @Delete('2.5/:entryId')
  @Roles('ADMIN', 'PIC')
  correctiveDelete(@Param('reportId') reportId: string, @Param('entryId') entryId: string, @Req() req: any) {
    const { actor, meta } = ctx(req);
    return this.data.deleteCorrective(reportId, entryId, actor, meta);
  }

  @Patch('2.6')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 60, ttl: THROTTLE_TTL } })
  scheduleLink(@Param('reportId') reportId: string, @Body() dto: ScheduleLinkDto, @Req() req: any) {
    const { actor, meta } = ctx(req);
    return this.data.upsertScheduleLink(reportId, dto, actor, meta);
  }

  @Post('2.7/:reportDeviceId/evidence')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: 30, ttl: THROTTLE_TTL } })
  @evidenceUpload()
  uploadEvidence(
    @Param('reportId') reportId: string,
    @Param('reportDeviceId') reportDeviceId: string,
    @Body() body: { evidenceType: string },
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any,
  ) {
    if (!file) throw new BadRequestException({ code: 'FILE_REJECTED', message: 'image file field "file" is required' });
    if (!body?.evidenceType) throw new BadRequestException({ code: 'INVALID_EVIDENCE_TYPE', message: 'evidenceType is required' });
    const { actor, meta } = ctx(req);
    return this.data.uploadEvidence(reportId, reportDeviceId, body.evidenceType, file, actor, meta);
  }

  @Delete('2.7/evidence/:evidenceId')
  @Roles('ADMIN', 'PIC')
  deleteEvidence(@Param('reportId') reportId: string, @Param('evidenceId') evidenceId: string, @Req() req: any) {
    const { actor, meta } = ctx(req);
    return this.data.deleteEvidence(reportId, evidenceId, actor, meta);
  }
}

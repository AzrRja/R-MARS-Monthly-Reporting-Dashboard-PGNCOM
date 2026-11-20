import { BadRequestException, Body, Controller, Get, Param, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { ImportsService } from './imports.service';
import { DeviceImportService } from './device-import.service';
import { ConflictResolutionService } from './conflict-resolution.service';
import { CreateImportLogDto, AddConflictDto, ResolveConflictDto } from './dto/import.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AreaGuard } from '../devices/area.guard';
import { MAX_CSV_BYTES } from './device-csv';
import { THROTTLE_IMPORT_LIMIT, THROTTLE_TTL } from '../common/throttle.config';
import { actorFromRequest, requestMeta, CONFLICT_RESOLUTIONS, ConflictResolutionName } from '../audit/audit-actions';

const deviceUpload = () =>
  UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_CSV_BYTES, files: 1 },
      fileFilter: (_req, file, cb) => {
        const name = (file.originalname || '').split(/[/\\]/).pop() || '';
        if (!/\.csv$/i.test(name) && !/\.xlsx$/i.test(name)) {
          return cb(new BadRequestException({ code: 'FILE_REJECTED', message: 'Only .csv and .xlsx files are supported' }) as any, false);
        }
        cb(null, true);
      },
    }),
  );

@UseGuards(JwtAuthGuard, RolesGuard, AreaGuard)
@Controller('imports')
export class ImportsController {
  constructor(private readonly svc: ImportsService, private readonly devices: DeviceImportService, private readonly resolutions: ConflictResolutionService) {}
  @Post() @Roles('ADMIN') create(@Body() dto: CreateImportLogDto) { return this.svc.createLog(dto); }

  @Post('devices/preview')
  @Roles('ADMIN')
  @deviceUpload()
  previewDevices(@UploadedFile() file: Express.Multer.File, @Req() req: any) {
    if (!file) throw new BadRequestException({ code: 'FILE_REJECTED', message: 'Device file field "file" (.csv/.xlsx) is required' });
    const actor = actorFromRequest(req);
    return this.devices.previewDevices(file, { userId: actor.userId, role: actor.role, username: actor.username }, requestMeta(req));
  }

  @Post('devices')
  @Roles('ADMIN')
  @deviceUpload()
  importDevices(@UploadedFile() file: Express.Multer.File, @Query('importId') importId: string | undefined, @Req() req: any) {
    if (!file && !importId) throw new BadRequestException({ code: 'FILE_REJECTED', message: 'Device file field "file" (.csv/.xlsx) or importId is required' });
    const actor = actorFromRequest(req);
    return this.devices.importDevices(file, importId, { userId: actor.userId, role: actor.role, username: actor.username }, requestMeta(req));
  }

  @Get() @Roles('ADMIN', 'PIC') findAll(@Req() req: any) { return this.svc.findAll(req.user); }
  @Get(':id') @Roles('ADMIN', 'PIC') findOne(@Param('id') id: string, @Req() req: any) { return this.svc.findOne(id, req.user); }
  @Get(':id/conflicts') @Roles('ADMIN', 'PIC') conflicts(@Param('id') id: string, @Req() req: any) { return this.devices.getConflicts(id, req.user); }
  @Post(':id/conflicts') @Roles('ADMIN') addConflict(@Param('id') id: string, @Body() dto: AddConflictDto) { return this.svc.addConflict(id, dto); }
  @Post(':id/conflicts/:cid/resolve')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: THROTTLE_IMPORT_LIMIT, ttl: THROTTLE_TTL } })
  resolveScoped(@Param('id') id: string, @Param('cid') cid: string, @Body() dto: ResolveConflictDto, @Req() req: any) {
    if (dto.decidedBy !== undefined && typeof dto.decidedBy === 'string') {
      throw new BadRequestException({ code: 'ACTOR_SPOOFING_BLOCKED', message: 'actor identity comes from auth context, not request body' });
    }
    const resolution = (dto.resolution ?? 'KEEP_EXISTING') as ConflictResolutionName;
    if (!Object.values(CONFLICT_RESOLUTIONS).includes(resolution)) {
      throw new BadRequestException({ code: 'RESOLUTION_INVALID', message: 'resolution must be KEEP_EXISTING, ACCEPT_SOURCE, or MARK_AS_REVIEWED' });
    }
    const actor = actorFromRequest(req);
    return this.resolutions.resolve({ importId: id, conflictId: cid, resolution, actor: { userId: actor.userId, role: actor.role, username: actor.username }, allowedAreas: req.user.allowedAreas, ...requestMeta(req) });
  }
  @Post('conflicts/:cid/resolve') @Roles('ADMIN') resolveLegacy(@Param('cid') cid: string, @Body() dto: ResolveConflictDto, @Req() req: any) {
    if (dto.decidedBy !== undefined && typeof dto.decidedBy === 'string') {
      throw new BadRequestException({ code: 'ACTOR_SPOOFING_BLOCKED', message: 'actor identity comes from auth context, not request body' });
    }
    const resolution = (dto.resolution ?? 'KEEP_EXISTING') as ConflictResolutionName;
    if (!Object.values(CONFLICT_RESOLUTIONS).includes(resolution)) {
      throw new BadRequestException({ code: 'RESOLUTION_INVALID', message: 'resolution must be KEEP_EXISTING, ACCEPT_SOURCE, or MARK_AS_REVIEWED' });
    }
    const actor = actorFromRequest(req);
    return this.resolutions.resolve({ importId: null, conflictId: cid, resolution, actor: { userId: actor.userId, role: actor.role, username: actor.username }, allowedAreas: req.user.allowedAreas, ...requestMeta(req) });
  }
}

import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AreaGuard } from '../devices/area.guard';
import { AuditService } from './audit.service';
import { AuditLogQueryDto } from './dto/audit-log-query.dto';

@UseGuards(JwtAuthGuard, RolesGuard, AreaGuard)
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @Roles('ADMIN', 'PIC')
  list(@Query() query: AuditLogQueryDto, @Req() req: any) {
    return this.audit.list(
      {
        actorUserId: query.actorUserId,
        action: query.action,
        entityType: query.entityType,
        entityId: query.entityId,
        from: query.from,
        to: query.to,
        take: query.take,
        skip: query.skip,
      },
      req.user,
    );
  }

  @Get(':id')
  @Roles('ADMIN', 'PIC')
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.audit.findOne(id, req.user);
  }
}

import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { CreateReportDto, UpdateReportDto } from './dto/create-report.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { actorFromRequest, requestMeta } from '../audit/audit-actions';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}
  @Post() @Roles('ADMIN') create(@Body() dto: CreateReportDto) { return this.reportsService.create(dto); }
  @Get() @Roles('ADMIN', 'PIC', 'VIEWER') findAll() { return this.reportsService.findAll(); }
  @Get(':id') @Roles('ADMIN', 'PIC', 'VIEWER') findOne(@Param('id') id: string) { return this.reportsService.findOne(id); }
  @Patch(':id') @Roles('ADMIN') update(@Param('id') id: string, @Body() dto: UpdateReportDto, @Req() req: any) {
    const actor = actorFromRequest(req);
    return this.reportsService.update(id, dto, { userId: actor.userId, role: actor.role, username: actor.username }, requestMeta(req));
  }
  @Delete(':id') @Roles('ADMIN') remove(@Param('id') id: string) { return this.reportsService.remove(id); }
  @Post(':id/snapshot') @Roles('ADMIN', 'PIC') snapshot(@Param('id') id: string) { return this.reportsService.snapshotReport(id); }
}

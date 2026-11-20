import { Body, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { CreateReportDto, UpdateReportDto } from './dto/create-report.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AreaGuard } from '../devices/area.guard';
import { actorFromRequest, requestMeta } from '../audit/audit-actions';

@UseGuards(JwtAuthGuard, RolesGuard, AreaGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}
  @Post() @Roles('ADMIN') create(@Body() dto: CreateReportDto) { return this.reportsService.create(dto); }
  @Get() @Roles('ADMIN', 'PIC', 'VIEWER') findAll(@Req() req: any) { return this.reportsService.findAll(req.user); }
  @Get(':id') @Roles('ADMIN', 'PIC', 'VIEWER') async findOne(@Param('id') id: string, @Req() req: any) {
    const report = await this.reportsService.findOne(id, req.user);
    if (!report) throw new NotFoundException('Report not found');
    return report;
  }
  @Patch(':id') @Roles('ADMIN', 'PIC') async update(@Param('id') id: string, @Body() dto: UpdateReportDto, @Req() req: any) {
    const report = await this.reportsService.findOne(id, req.user);
    if (!report) throw new ForbiddenException('No access to this report');
    const actor = actorFromRequest(req);
    return this.reportsService.update(id, dto, { userId: actor.userId, role: actor.role, username: actor.username }, requestMeta(req));
  }
  @Delete(':id') @Roles('ADMIN', 'PIC') async remove(@Param('id') id: string, @Req() req: any) {
    const report = await this.reportsService.findOne(id, req.user);
    if (!report) throw new ForbiddenException('No access to this report');
    return this.reportsService.remove(id);
  }
  @Post(':id/snapshot') @Roles('ADMIN', 'PIC') async snapshot(@Param('id') id: string, @Req() req: any) {
    const report = await this.reportsService.findOne(id, req.user);
    if (!report) throw new ForbiddenException('No access to this report');
    return this.reportsService.snapshotReport(id, req.user);
  }
}

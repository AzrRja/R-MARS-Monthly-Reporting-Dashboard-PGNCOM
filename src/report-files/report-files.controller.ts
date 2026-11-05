import { Body, Controller, ForbiddenException, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ReportFilesService } from './report-files.service';
import { CreateReportFileDto } from './dto/create-report-file.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AreaGuard } from '../devices/area.guard';
import { PrismaService } from '../prisma/prisma.service';

@UseGuards(JwtAuthGuard, RolesGuard, AreaGuard)
@Controller('report-files')
export class ReportFilesController {
  constructor(private readonly svc: ReportFilesService, private readonly prisma: PrismaService) {}

  @Post() @Roles('ADMIN', 'PIC')
  async create(@Body() dto: CreateReportFileDto, @Req() req: any) {
    if (req.user.role !== 'ADMIN') {
      const report = await this.prisma.report.findUnique({ where: { id: dto.reportId }, select: { area: true } });
      const areas: string[] = req.user.allowedAreas ?? [];
      if (!report || !areas.some(a => a.toUpperCase() === report.area.toUpperCase())) {
        throw new ForbiddenException({ code: 'AREA_ACCESS_DENIED', message: 'access denied' });
      }
    }
    return this.svc.create(dto);
  }

  @Get() @Roles('ADMIN', 'PIC', 'VIEWER')
  async findByReport(@Query('reportId') reportId: string, @Req() req: any) {
    if (req.user.role !== 'ADMIN') {
      const report = await this.prisma.report.findUnique({ where: { id: reportId }, select: { area: true } });
      const areas: string[] = req.user.allowedAreas ?? [];
      if (!report || !areas.some(a => a.toUpperCase() === report.area.toUpperCase())) {
        throw new ForbiddenException({ code: 'AREA_ACCESS_DENIED', message: 'access denied' });
      }
    }
    return this.svc.findByReport(reportId);
  }
}

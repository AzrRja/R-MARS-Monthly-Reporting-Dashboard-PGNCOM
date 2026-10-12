import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ReportFilesService } from './report-files.service';
import { CreateReportFileDto } from './dto/create-report-file.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('report-files')
export class ReportFilesController {
  constructor(private readonly svc: ReportFilesService) {}
  @Post() @Roles('ADMIN', 'PIC') create(@Body() dto: CreateReportFileDto) { return this.svc.create(dto); }
  @Get() @Roles('ADMIN', 'PIC', 'VIEWER') findByReport(@Query('reportId') reportId: string) { return this.svc.findByReport(reportId); }
}

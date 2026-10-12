// @ts-nocheck
import { Controller, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ReportGeneratorService } from './report-generator.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { THROTTLE_GENERATE_LIMIT, THROTTLE_TTL } from '../common/throttle.config';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reports')
export class ReportGeneratorController {
  constructor(private readonly gen: ReportGeneratorService) {}
  @Post(':id/generate-docx')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: THROTTLE_GENERATE_LIMIT, ttl: THROTTLE_TTL } })
  generate(@Param('id') id: string) { return this.gen.generateReportDocx(id); }
}

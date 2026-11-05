import { Controller, ForbiddenException, Inject, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AreaGuard } from '../devices/area.guard';
import { actorFromRequest, requestMeta } from '../audit/audit-actions';
import { THROTTLE_GENERATE_LIMIT, THROTTLE_TTL } from '../common/throttle.config';
import { PrismaService } from '../prisma/prisma.service';

export const REPORT_WORKFLOW_SERVICE = 'REPORT_WORKFLOW_SERVICE';

@UseGuards(JwtAuthGuard, RolesGuard, AreaGuard)
@Controller('reports')
export class ReportGeneratorController {
  constructor(@Inject(REPORT_WORKFLOW_SERVICE) private readonly workflow: any, private readonly prisma: PrismaService) {}

  @Post(':id/generate-docx')
  @Roles('ADMIN', 'PIC')
  @Throttle({ default: { limit: THROTTLE_GENERATE_LIMIT, ttl: THROTTLE_TTL } })
  async generate(@Param('id') id: string, @Req() req: any) {
    if (req.user.role !== 'ADMIN') {
      const report = await this.prisma.report.findUnique({ where: { id }, select: { area: true } });
      const areas: string[] = req.user.allowedAreas ?? [];
      if (!report || !areas.some(a => a.toUpperCase() === report.area.toUpperCase())) {
        throw new ForbiddenException({ code: 'AREA_ACCESS_DENIED', message: 'access denied' });
      }
    }
    const actor = actorFromRequest(req);
    const result = await this.workflow.generateReport(id, { userId: actor.userId, role: actor.role, username: actor.username }, requestMeta(req));
    const { outPath: _, ...safe } = result;
    return safe;
  }
}

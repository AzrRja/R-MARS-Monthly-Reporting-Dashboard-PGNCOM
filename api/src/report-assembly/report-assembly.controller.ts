import { Controller, ForbiddenException, Get, Param, Req, UseGuards } from '@nestjs/common';
import { ReportAssemblyService } from './report-assembly.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AreaGuard } from '../devices/area.guard';
import { PrismaService } from '../prisma/prisma.service';

@UseGuards(JwtAuthGuard, RolesGuard, AreaGuard)
@Controller('reports')
export class ReportAssemblyController {
  constructor(private readonly assembly: ReportAssemblyService, private readonly prisma: PrismaService) {}

  private async assertArea(id: string, user: any) {
    if (user.role === 'ADMIN') return;
    const report = await this.prisma.report.findUnique({ where: { id }, select: { area: true } });
    const areas: string[] = user.allowedAreas ?? [];
    if (!report || !areas.some(a => a.toUpperCase() === report.area.toUpperCase())) {
      throw new ForbiddenException({ code: 'AREA_ACCESS_DENIED', message: 'access denied' });
    }
  }

  @Get(':id/assembly')
  @Roles('ADMIN', 'PIC', 'VIEWER')
  async assemblyData(@Param('id') id: string, @Req() req: any) {
    await this.assertArea(id, req.user);
    return this.assembly.assemble(id);
  }

  @Get(':id/assembly/validate')
  @Roles('ADMIN', 'PIC', 'VIEWER')
  async validate(@Param('id') id: string, @Req() req: any) {
    await this.assertArea(id, req.user);
    return this.assembly.assemble(id).then(d => d.validation);
  }
}

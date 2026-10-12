import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ReportAssemblyService } from './report-assembly.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reports')
export class ReportAssemblyController {
  constructor(private readonly assembly: ReportAssemblyService) {}

  @Get(':id/assembly')
  @Roles('ADMIN', 'PIC', 'VIEWER')
  assemblyData(@Param('id') id: string) {
    return this.assembly.assemble(id);
  }

  @Get(':id/assembly/validate')
  @Roles('ADMIN', 'PIC', 'VIEWER')
  validate(@Param('id') id: string) {
    return this.assembly.assemble(id).then(d => d.validation);
  }
}

import { Module } from '@nestjs/common';
import { ReportAssemblyService } from './report-assembly.service';
import { ReportAssemblyController } from './report-assembly.controller';

@Module({ providers: [ReportAssemblyService], controllers: [ReportAssemblyController], exports: [ReportAssemblyService] })
export class ReportAssemblyModule {}

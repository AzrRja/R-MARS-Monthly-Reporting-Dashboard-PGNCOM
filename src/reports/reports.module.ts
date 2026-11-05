import { Module } from '@nestjs/common';
import { ReportAssemblyModule } from '../report-assembly/report-assembly.module';
import { ReportGeneratorModule } from '../report-generator/report-generator.module';
import { AuditModule } from '../audit/audit.module';
import { StorageModule } from '../storage/storage.module';
import { ReportsService } from './reports.service';
import { ReportsController } from './reports.controller';
import { ReportValidationService } from './report-validation.service';
import { ReportWorkflowService } from './report-workflow.service';
import { ReportWorkflowController } from './report-workflow.controller';
import { GotenbergClient } from './gotenberg.client';

@Module({
  imports: [ReportAssemblyModule, ReportGeneratorModule, AuditModule, StorageModule],
  providers: [ReportsService, ReportValidationService, ReportWorkflowService, GotenbergClient],
  controllers: [ReportsController, ReportWorkflowController],
  exports: [ReportsService, ReportValidationService, ReportWorkflowService],
})
export class ReportsModule {}

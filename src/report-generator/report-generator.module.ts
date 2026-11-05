import { Module, forwardRef } from '@nestjs/common';
import { ReportAssemblyModule } from '../report-assembly/report-assembly.module';
import { DocxTemplateService } from './docx-template.service';
import { ReportGeneratorService } from './report-generator.service';
import { ReportGeneratorController, REPORT_WORKFLOW_SERVICE } from './report-generator.controller';
import { TemplateController } from './template.controller';
import { DocxStructureValidator } from './validation/docx-structure.validator';
import { DocxFidelityValidator } from './validation/docx-fidelity.validator';
import { Section21Service } from './section/section-21.service';
import { Section22Service } from './section/section-22.service';
import { Section23Service } from './section/section-23.service';
import { Section24Service } from './section/section-24.service';
import { Section25Service } from './section/section-25.service';
import { Section26Service } from './section/section-26.service';
import { Section27Service } from './section/section-27.service';
import { PermitService } from './permit.service';
import { ReportArtifactStore } from './report-artifact-store';
import { StorageModule } from '../storage/storage.module';
import { ReportsModule } from '../reports/reports.module';
import { ReportWorkflowService } from '../reports/report-workflow.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [ReportAssemblyModule, StorageModule, PrismaModule, forwardRef(() => ReportsModule)],
  providers: [
    DocxTemplateService,
    ReportArtifactStore,
    ReportGeneratorService,

    DocxStructureValidator,
    DocxFidelityValidator,
    Section21Service,
    Section22Service,
    Section23Service,
    Section24Service,
    Section25Service,
    Section26Service,
    Section27Service,
    PermitService,
    {
      provide: REPORT_WORKFLOW_SERVICE,
      useExisting: forwardRef(() => ReportWorkflowService),
    },
  ],
  controllers: [ReportGeneratorController, TemplateController],
  exports: [DocxTemplateService, ReportGeneratorService],
})
export class ReportGeneratorModule {}

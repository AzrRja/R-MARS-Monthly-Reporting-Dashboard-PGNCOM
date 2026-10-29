import { ReportsService } from './dist/reports/reports.service';
import { AuditService } from './dist/audit/audit.service';
import { CreateReportDto } from './dist/reports/dto/create-report.dto';
import { ReportWorkflowService } from './dist/reports/report-workflow.service';
import { ReportValidationService } from './dist/reports/report-validation.service';
import { ReportAssemblyService } from './dist/report-assembly/report-assembly.service';
import { DocxTemplateService } from './dist/report-generator/docx-template.service';
import { ReportGeneratorService } from './dist/report-generator/report-generator.service';
import { Section21Service } from './dist/report-generator/section/section-21.service';
import { Section22Service } from './dist/report-generator/section/section-22.service';
import { Section23Service } from './dist/report-generator/section/section-23.service';
import { Section24Service } from './dist/report-generator/section/section-24.service';
import { Section25Service } from './dist/report-generator/section/section-25.service';
import { Section26Service } from './dist/report-generator/section/section-26.service';
import { Section27Service } from './dist/report-generator/section/section-27.service';
import { DocxStructureValidator } from './dist/report-generator/validation/docx-structure.validator';
import { DocxFidelityValidator } from './dist/report-generator/validation/docx-fidelity.validator';
import { LocalFileStorage } from './dist/storage/file-storage';
import { AuthActor } from './dist/audit/audit-actions';

const ACTOR: AuthActor = { userId: 'u-admin-1', role: 'ADMIN', username: 'admin' };

async function run() {
  const { fakePrisma } = await import('./test/report-creation.spec.js');
  const prisma = fakePrisma({});
  const auditService = new AuditService(prisma);
  const reportsService = new ReportsService(prisma, auditService);
  const tpl = new DocxTemplateService();
  const assembly = new ReportAssemblyService(prisma);
  const gen = new ReportGeneratorService(prisma, tpl, assembly, new Section21Service(), new Section22Service(), new Section23Service(), new Section24Service(), new Section25Service(), new Section26Service(), new Section27Service(), assembly, new DocxStructureValidator(), new DocxFidelityValidator());
  const workflow = new ReportWorkflowService(prisma, new ReportValidationService(prisma), assembly, tpl, gen, auditService, new LocalFileStorage());

  const dto: CreateReportDto = {
    region: 'REGION I',
    area: 'LAMPUNG',
    periodStart: '2026-08-21',
    periodEnd: '2026-09-20',
  };
  const report = await reportsService.create(dto);
  await reportsService.snapshotReportInternal(report.id);
  const genResult = await workflow.generateReport(report.id, ACTOR);
  const buffer = await workflow.downloadFile(report.id, genResult.reportFile!.id);
  
  const PizZip = (require('pizzip') as any);
  const zip = new PizZip(buffer.buffer);
  const docXml = zip.file('word/document.xml').asText();
  
  console.log('=== Checking for 2025-02-20 ===');
  console.log('w:fullDate="2025-02-20" present:', docXml.includes('w:fullDate="2025-02-20"'));
  
  const lines = docXml.split('\n');
  let inT6 = false;
  let s25Lines: string[] = [];
  let count = 0;
  for (const line of lines) {
    if (line.includes('T6') || (count > 0 && count < 50)) {
      if (line.includes('T6')) inT6 = true;
      if (inT6) {
        s25Lines.push(line);
        count++;
      }
    }
  }
  console.log('=== S2.5 Section (T6) lines ===');
  console.log(s25Lines.join('\n'));
}

run().catch(console.error);

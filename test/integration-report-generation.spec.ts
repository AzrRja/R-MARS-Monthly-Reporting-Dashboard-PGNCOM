import { ReportsService } from '../src/reports/reports.service';
import { AuditService } from '../src/audit/audit.service';
import { CreateReportDto } from '../src/reports/dto/create-report.dto';
import { ReportWorkflowService } from '../src/reports/report-workflow.service';
import { ReportValidationService } from '../src/reports/report-validation.service';
import { ReportAssemblyService } from '../src/report-assembly/report-assembly.service';
import { DocxTemplateService } from '../src/report-generator/docx-template.service';
import { ReportGeneratorService } from '../src/report-generator/report-generator.service';
import { Section21Service } from '../src/report-generator/section/section-21.service';
import { Section22Service } from '../src/report-generator/section/section-22.service';
import { Section23Service } from '../src/report-generator/section/section-23.service';
import { Section24Service } from '../src/report-generator/section/section-24.service';
import { Section25Service } from '../src/report-generator/section/section-25.service';
import { Section26Service } from '../src/report-generator/section/section-26.service';
import { Section27Service } from '../src/report-generator/section/section-27.service';
import { DocxStructureValidator } from '../src/report-generator/validation/docx-structure.validator';
import { DocxFidelityValidator } from '../src/report-generator/validation/docx-fidelity.validator';
import { LocalFileStorage } from '../src/storage/file-storage';
import { AuthActor } from '../src/audit/audit-actions';
import { PrismaService } from '../src/prisma/prisma.service';
import PizZip from 'pizzip';

const ACTOR: AuthActor = { userId: 'u-admin-1', role: 'ADMIN', username: 'admin' };

describe('Integration Report Generation', () => {
  let prisma: PrismaService;
  let reportsService: ReportsService;
  let workflow: ReportWorkflowService;

  beforeAll(() => {
    prisma = new PrismaService();
    const auditService = new AuditService(prisma);
    reportsService = new ReportsService(prisma, auditService);
    const tpl = new DocxTemplateService();
    const assembly = new ReportAssemblyService(prisma);
    const validation = new ReportValidationService(assembly);
    const structValidator = new DocxStructureValidator(tpl);
    const fidelityValidator = new DocxFidelityValidator();
    const s21 = new Section21Service(tpl);
    const s22 = new Section22Service(tpl);
    const s23 = new Section23Service(tpl);
    const s24 = new Section24Service(tpl);
    const s25 = new Section25Service(tpl);
    const s26 = new Section26Service(tpl);
    const s27 = new Section27Service(tpl);
    const gen = new ReportGeneratorService(prisma, tpl, structValidator, fidelityValidator, s21, s22, s23, s24, s25, s26, s27, assembly);
    workflow = new ReportWorkflowService(prisma, validation, assembly, tpl, gen, auditService, new LocalFileStorage());
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('generates report workflow and verifies document integrity', async () => {
    const today = new Date();
    // Unique test period in the far future to prevent duplicate period conflicts
    const randomOffset = Math.floor(Math.random() * 10000);
    const periodStart = new Date(today.getTime() + (10000 + randomOffset) * 86400000);
    const periodEnd = new Date(periodStart.getTime() + 29 * 86400000);

    const dto: CreateReportDto = {
      region: 'REGION I',
      area: 'LAMPUNG',
      periodStart: periodStart.toISOString().split('T')[0],
      periodEnd: periodEnd.toISOString().split('T')[0],
      contractNumber: '061200.PK/HK.02/OMM/2024',
    };

    const report = await reportsService.create(dto);
    expect(report.id).toBeDefined();

    try {
      await reportsService.snapshotReport(report.id);
      const genResult = await workflow.generateReport(report.id, ACTOR);
      expect(genResult.status).toBe('GENERATED');
      expect(genResult.reportFile).toBeDefined();

      if (genResult.reportFile) {
        const download = await workflow.downloadFile(report.id, genResult.reportFile.id);
        const zip = new PizZip(download.buffer);
        const docXml = zip.file('word/document.xml')?.asText();

        expect(docXml).toBeDefined();
        if (docXml) {
          expect(docXml.includes('2025-02-20')).toBe(false);
          expect(docXml.includes('sharepoint.example.com')).toBe(false);
          expect(docXml.includes('example.com/sample_url')).toBe(false);
          expect(docXml.includes('0000175')).toBe(false);
          expect(docXml.includes('Jawal Rencana')).toBe(true);
          expect(docXml.includes('Compiring Usage Wifi')).toBe(true);
        }
      }
    } finally {
      // Clean up report created for integration test
      await prisma.report.delete({ where: { id: report.id } }).catch(() => {});
    }
  }, 30000);
});


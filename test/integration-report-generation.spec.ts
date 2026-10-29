import { ReportsService } from '../src/reports/reports.service';
import { AuditService } from '../src/audit/audit.service';
import { CreateReportDto } from '../src/reports/dto/create-report.dto';
import { ReportWorkflowService } from '../src/reports/report-workflow.service';
import { GotenbergClient } from '../src/reports/gotenberg.client';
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
import { PermitService } from '../src/report-generator/permit.service';
import { ReportArtifactStore } from '../src/report-generator/report-artifact-store';
import { DocxStructureValidator } from '../src/report-generator/validation/docx-structure.validator';
import { DocxFidelityValidator } from '../src/report-generator/validation/docx-fidelity.validator';
import { LocalFileStorage } from '../src/storage/file-storage';
import { AuthActor } from '../src/audit/audit-actions';
import { PrismaService } from '../src/prisma/prisma.service';
import PizZip from 'pizzip';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const ACTOR: AuthActor = { userId: 'u-admin-1', role: 'ADMIN', username: 'admin' };

/** Databases this integration test is permitted to write to. */
const ALLOWED_DATABASES = ['rmars_dev', 'rmars_test', 'rmars_integration'];
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];

/**
 * Refuses to run against anything that does not look like the local
 * development/test database. Set RMARS_ALLOW_NONLOCAL_TEST_DB=1 to override
 * deliberately (e.g. a containerized CI database).
 */
function assertSafeDatabaseTarget(): void {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    throw new Error(
      'Integration test requires DATABASE_URL. Refusing to run without a verified local test database.',
    );
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('DATABASE_URL is not a valid URL. Refusing to run the integration test.');
  }
  const database = url.pathname.replace(/^\//, '');
  const allowNonLocal = process.env.RMARS_ALLOW_NONLOCAL_TEST_DB === '1';

  if (!LOCAL_HOSTS.includes(url.hostname)) {
    if (!allowNonLocal) {
      throw new Error(
        `Refusing to run the integration test against non-local host "${url.hostname}". ` +
          'Set RMARS_ALLOW_NONLOCAL_TEST_DB=1 only if that database is disposable.',
      );
    }
    // eslint-disable-next-line no-console
    console.warn(`[integration] non-local database host "${url.hostname}" allowed by RMARS_ALLOW_NONLOCAL_TEST_DB=1`);
  }
  if (!ALLOWED_DATABASES.includes(database)) {
    throw new Error(
      `Refusing to run the integration test against database "${database}". ` +
        `Allowed: ${ALLOWED_DATABASES.join(', ')}.`,
    );
  }
}

function isMissingRecord(e: unknown): boolean {
  return (e as { code?: string } | null)?.code === 'P2025';
}

describe('Integration Report Generation', () => {
  let prisma: PrismaService;
  let reportsService: ReportsService;
  let workflow: ReportWorkflowService;
  let storageRoot: string;

  /**
   * Removes only the rows this test owns: the report it created (cascades to
   * report_devices/report_files/…) plus the audit rows keyed to that report id.
   * `AuditLog` has no FK, so it is deleted explicitly and narrowly.
   */
  async function cleanupReport(reportId: string): Promise<void> {
    const failures: unknown[] = [];

    try {
      await prisma.report.delete({ where: { id: reportId } });
    } catch (e) {
      if (!isMissingRecord(e)) failures.push(e);
    }

    try {
      await prisma.auditLog.deleteMany({ where: { entityType: 'Report', entityId: reportId } });
    } catch (e) {
      failures.push(e);
    }

    if (failures.length === 1) throw failures[0];
    if (failures.length > 1) throw new AggregateError(failures, 'integration cleanup failed');
  }

  beforeAll(async () => {
    assertSafeDatabaseTarget();
    // Isolated temp storage root: never write into the repository's default
    // cwd/generated directory. Cleaned up in afterAll.
    storageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rmars-intgen-'));
    prisma = new PrismaService();
    // Seed minimal Device fixtures for LAMPUNG area (13 devices expected by validation).
    const lampungDevices = Array.from({ length: 13 }, (_, i) => ({
      aliasRaw: `LAMP_T${i + 1} Fixture`,
      aliasNormalized: `LAMP_T${i + 1} Fixture`,
      location: 'Lampung',
      radioType: 'PNC460 UL',
      serialNumber: `FIX${String(i + 1).padStart(5, '0')}`,
      subscribeNumber: String(9000001 + i),
      gsmNumber: null,
      imei1: null,
      imei2: null,
    }));
    await prisma.device.createMany({ data: lampungDevices, skipDuplicates: true });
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
    const artifacts = new ReportArtifactStore(prisma, new LocalFileStorage(storageRoot));
    const gen = new ReportGeneratorService(prisma, tpl, structValidator, fidelityValidator, s21, s22, s23, s24, s25, s26, s27, assembly, artifacts, new PermitService());
    workflow = new ReportWorkflowService(prisma, validation, assembly, tpl, gen, new GotenbergClient(), auditService, new LocalFileStorage(storageRoot));
  });

  afterAll(async () => {
    // Clean up test-owned device fixtures.
    try {
      await prisma.device.deleteMany({ where: { serialNumber: { startsWith: 'FIX' } } });
    } catch {}
    await prisma.$disconnect();
    // Only the exact temp dir created above is removed.
    fs.rmSync(storageRoot, { recursive: true, force: true });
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

    let bodyError: unknown = null;
    try {
      await reportsService.snapshotReportInternal(report.id);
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
          // R-01-7: header reflow inserts <w:br/> inside long labels, so these
          // invariants are checked on tag-stripped text, not raw XML.
          const docText = docXml
            .replace(/<w:br\s*\/>/g, '')
            .replace(/<w:tab\s*\/>/g, ' ')
            .replace(/<\/w:p>/g, '\n')
            .replace(/<[^>]+>/g, '')
            .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
          expect(docText.includes('Jadwal Rencana')).toBe(true);
          expect(docText.includes('Jawal ')).toBe(false);
          expect(docText.includes('Compiring Usage Wifi')).toBe(true);
          // R-01-7 Task D: no permit uploaded for this report, so the master
          // template's pre-filled permit scan must not ship in the output.
          expect(docXml.includes('rId39')).toBe(false);
          expect(zip.file('word/media/image21.png')).toBeNull();
        }
      }

      // Test-only switch used to prove that cleanup also runs when an
      // assertion fails. Never set outside deliberate cleanup verification.
      if (process.env.RMARS_INTEGRATION_FORCE_FAILURE === '1') {
        throw new Error('RMARS_INTEGRATION_FORCE_FAILURE=1: intentional assertion failure');
      }
    } catch (e) {
      bodyError = e;
    }

    let cleanupError: unknown = null;
    try {
      await cleanupReport(report.id);
    } catch (e) {
      cleanupError = e;
    }

    if (cleanupError) {
      // eslint-disable-next-line no-console
      console.error(`[integration] cleanup failed for reportId=${report.id}:`, cleanupError);
    }
    if (bodyError) throw bodyError;
    if (cleanupError) throw cleanupError;

    // Cleanup must be complete: nothing owned by this test may remain.
    expect(await prisma.report.findUnique({ where: { id: report.id } })).toBeNull();
    expect(await prisma.auditLog.count({ where: { entityType: 'Report', entityId: report.id } })).toBe(0);
  }, 30000);
});

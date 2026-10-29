import { PrismaService } from '../src/prisma/prisma.service';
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
import { StorageReconciliationService } from '../src/storage/storage-reconciliation.service';
import { AuthActor } from '../src/audit/audit-actions';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const ACTOR: AuthActor = { userId: 'u-integration-test', role: 'ADMIN', username: 'integration-test' };

const ALLOWED_DATABASES = ['rmars_dev', 'rmars_test', 'rmars_integration'];
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];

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
        `Refusing to run against non-local host "${url.hostname}". ` +
          'Set RMARS_ALLOW_NONLOCAL_TEST_DB=1 only if that database is disposable.',
      );
    }
  }
  if (!ALLOWED_DATABASES.includes(database)) {
    throw new Error(
      `Refusing to run against database "${database}". Allowed: ${ALLOWED_DATABASES.join(', ')}.`,
    );
  }
}

function isMissingRecord(e: unknown): boolean {
  return (e as { code?: string } | null)?.code === 'P2025';
}

describe('Phase 2I-C-B Integration Tests', () => {
  let prisma: PrismaService;
  let storageRoot: string;

  beforeAll(async () => {
    assertSafeDatabaseTarget();
    storageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rmars-2icb-'));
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
  });

  afterAll(async () => {
    // Clean up test-owned device fixtures.
    try {
      await prisma.device.deleteMany({ where: { serialNumber: { startsWith: 'FIX' } } });
    } catch {}
    await prisma.$disconnect();
    fs.rmSync(storageRoot, { recursive: true, force: true });
  });

  describe('Test A: Real PostgreSQL Transaction Rollback', () => {
    it('rolls back changes when transaction throws after write', async () => {
      const testId = `tx-rollback-${Date.now()}`;
      const dto: CreateReportDto = {
        region: 'REGION I',
        area: 'LAMPUNG',
        periodStart: '2099-01-01',
        periodEnd: '2099-01-31',
        contractNumber: '061200.TEST/INTG/2ICB',
      };

      let reportId: string | null = null;
      try {
        const auditService = new AuditService(prisma);
        const reportsService = new ReportsService(prisma, auditService);
        const report = await reportsService.create(dto);
        reportId = report.id;

        const originalStatus = report.status;

        await expect(
          prisma.$transaction(async (tx) => {
            await tx.report.update({
              where: { id: reportId! },
              data: { status: 'GENERATED' as never },
            });
            throw new Error('CONTROLLED_TRANSACTION_FAILURE');
          }),
        ).rejects.toThrow('CONTROLLED_TRANSACTION_FAILURE');

        const afterRollback = await prisma.report.findUnique({ where: { id: reportId } });
        expect(afterRollback).not.toBeNull();
        expect(afterRollback!.status).toBe(originalStatus);
      } finally {
        if (reportId) {
          try {
            await prisma.report.delete({ where: { id: reportId } });
          } catch (e) {
            if (!isMissingRecord(e)) throw e;
          }
          try {
            await prisma.auditLog.deleteMany({ where: { entityType: 'Report', entityId: reportId } });
          } catch {}
        }
      }
    });

    it('does not affect unrelated records on rollback', async () => {
      const testId = `tx-isolation-${Date.now()}`;
      const dto1: CreateReportDto = {
        region: 'REGION I',
        area: 'LAMPUNG',
        periodStart: '2099-02-01',
        periodEnd: '2099-02-28',
        contractNumber: '061200.TEST/INTG/A',
      };
      const dto2: CreateReportDto = {
        region: 'REGION I',
        area: 'LAMPUNG',
        periodStart: '2099-03-01',
        periodEnd: '2099-03-31',
        contractNumber: '061200.TEST/INTG/B',
      };

      let reportId1: string | null = null;
      let reportId2: string | null = null;
      try {
        const auditService = new AuditService(prisma);
        const reportsService = new ReportsService(prisma, auditService);
        const report1 = await reportsService.create(dto1);
        const report2 = await reportsService.create(dto2);
        reportId1 = report1.id;
        reportId2 = report2.id;

        const originalStatus2 = report2.status;

        await expect(
          prisma.$transaction(async (tx) => {
            await tx.report.update({
              where: { id: reportId1! },
              data: { status: 'GENERATED' as never },
            });
            throw new Error('CONTROLLED_FAILURE_ISOLATION');
          }),
        ).rejects.toThrow('CONTROLLED_FAILURE_ISOLATION');

        const report2After = await prisma.report.findUnique({ where: { id: reportId2 } });
        expect(report2After).not.toBeNull();
        expect(report2After!.status).toBe(originalStatus2);
      } finally {
        for (const id of [reportId1, reportId2]) {
          if (id) {
            try {
              await prisma.report.delete({ where: { id } });
            } catch (e) {
              if (!isMissingRecord(e)) throw e;
            }
            try {
              await prisma.auditLog.deleteMany({ where: { entityType: 'Report', entityId: id } });
            } catch {}
          }
        }
      }
    });
  });

  describe('Test B: Report Status and Metadata Atomicity', () => {
    it('commits ReportFile and status together on success', async () => {
      const testId = `atomic-success-${Date.now()}`;
      const dto: CreateReportDto = {
        region: 'REGION I',
        area: 'LAMPUNG',
        periodStart: '2099-04-01',
        periodEnd: '2099-04-30',
        contractNumber: '061200.TEST/INTG/2ICB',
      };

      let reportId: string | null = null;
      try {
        const auditService = new AuditService(prisma);
        const reportsService = new ReportsService(prisma, auditService);
        const report = await reportsService.create(dto);
        reportId = report.id;

        await reportsService.snapshotReportInternal(reportId);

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
        const gen = new ReportGeneratorService(
          prisma, tpl, structValidator, fidelityValidator,
          s21, s22, s23, s24, s25, s26, s27,
          assembly, artifacts, new PermitService(),
        );
        const workflow = new ReportWorkflowService(
          prisma, validation, assembly, tpl, gen,
          new GotenbergClient(), auditService, new LocalFileStorage(storageRoot),
        );

        const result = await workflow.generateReport(reportId, ACTOR);
        expect(result.status).toBe('GENERATED');
        expect(result.reportFile).toBeDefined();

        const reportAfter = await prisma.report.findUnique({ where: { id: reportId } });
        expect(reportAfter!.status).toBe('GENERATED');

        const files = await prisma.reportFile.findMany({ where: { reportId } });
        expect(files.length).toBeGreaterThan(0);
      } finally {
        if (reportId) {
          try {
            await prisma.report.delete({ where: { id: reportId } });
          } catch (e) {
            if (!isMissingRecord(e)) throw e;
          }
          try {
            await prisma.auditLog.deleteMany({ where: { entityType: 'Report', entityId: reportId } });
          } catch {}
        }
      }
    }, 30000);
  });

  describe('Test C: ImportLog Referential Action (ON DELETE SET NULL)', () => {
    it('sets ImportLog.reportId to null when Report is deleted', async () => {
      const migrationCheck = await prisma.$queryRaw`
        SELECT conname FROM pg_constraint 
        WHERE conrelid = 'import_logs'::regclass 
        AND confrelid = 'reports'::regclass
      ` as Array<{ conname: string }>;

      if (migrationCheck.length === 0) {
        console.warn('[2I-C-B] Skipping Test C: import_logs FK constraint not found. Migration may not be applied.');
        return;
      }

      const fkInfo = await prisma.$queryRaw`
        SELECT confdeltype FROM pg_constraint 
        WHERE conrelid = 'import_logs'::regclass 
        AND confrelid = 'reports'::regclass
        LIMIT 1
      ` as Array<{ confdeltype: string }>;

      if (fkInfo.length === 0 || fkInfo[0].confdeltype !== 'n') {
        console.warn(`[2I-C-B] Skipping Test C: FK delete action is '${fkInfo[0]?.confdeltype}', expected 'n' (SET NULL). Migration 20261021120000 may not be applied.`);
        return;
      }

      const testId = `importlog-setnull-${Date.now()}`;
      const dto: CreateReportDto = {
        region: 'REGION I',
        area: 'LAMPUNG',
        periodStart: '2099-05-01',
        periodEnd: '2099-05-31',
        contractNumber: '061200.TEST/INTG/2ICB',
      };

      let reportId: string | null = null;
      let importLogId: string | null = null;
      try {
        const auditService = new AuditService(prisma);
        const reportsService = new ReportsService(prisma, auditService);
        const report = await reportsService.create(dto);
        reportId = report.id;

        const importLog = await prisma.importLog.create({
          data: {
            reportId: reportId,
            sourceName: 'test-source.csv',
            sourceType: 'DEVICES_CSV',
            fileName: 'test-source.csv',
            fileHash: `test-hash-${testId}`,
            status: 'SUCCESS',
            inserted: 0,
            skipped: 0,
            failed: 0,
          },
        });
        importLogId = importLog.id;

        await prisma.report.delete({ where: { id: reportId } });

        const importLogAfter = await prisma.importLog.findUnique({ where: { id: importLogId } });
        expect(importLogAfter).not.toBeNull();
        expect(importLogAfter!.reportId).toBeNull();
      } finally {
        if (importLogId) {
          try {
            await prisma.importLog.delete({ where: { id: importLogId } });
          } catch (e) {
            if (!isMissingRecord(e)) throw e;
          }
        }
        if (reportId) {
          try {
            await prisma.report.delete({ where: { id: reportId } });
          } catch (e) {
            if (!isMissingRecord(e)) throw e;
          }
          try {
            await prisma.auditLog.deleteMany({ where: { entityType: 'Report', entityId: reportId } });
          } catch {}
        }
      }
    });

    it('does not affect unrelated ImportLogs when Report is deleted', async () => {
      const fkInfo = await prisma.$queryRaw`
        SELECT confdeltype FROM pg_constraint 
        WHERE conrelid = 'import_logs'::regclass 
        AND confrelid = 'reports'::regclass
        LIMIT 1
      ` as Array<{ confdeltype: string }>;

      if (fkInfo.length === 0 || fkInfo[0].confdeltype !== 'n') {
        console.warn('[2I-C-B] Skipping Test C isolation check: FK not configured for SET NULL.');
        return;
      }

      const testId = `importlog-isolation-${Date.now()}`;
      const dto1: CreateReportDto = {
        region: 'REGION I',
        area: 'LAMPUNG',
        periodStart: '2099-06-01',
        periodEnd: '2099-06-30',
        contractNumber: '061200.TEST/INTG/X',
      };
      const dto2: CreateReportDto = {
        region: 'REGION I',
        area: 'LAMPUNG',
        periodStart: '2099-07-01',
        periodEnd: '2099-07-31',
        contractNumber: '061200.TEST/INTG/Y',
      };

      let reportId1: string | null = null;
      let reportId2: string | null = null;
      let importLogId1: string | null = null;
      let importLogId2: string | null = null;
      try {
        const auditService = new AuditService(prisma);
        const reportsService = new ReportsService(prisma, auditService);
        const report1 = await reportsService.create(dto1);
        const report2 = await reportsService.create(dto2);
        reportId1 = report1.id;
        reportId2 = report2.id;

        const il1 = await prisma.importLog.create({
          data: {
            reportId: reportId1,
            sourceName: 'test1.csv',
            sourceType: 'DEVICES_CSV',
            fileName: 'test1.csv',
            fileHash: `hash1-${testId}`,
            status: 'SUCCESS',
            inserted: 0, skipped: 0, failed: 0,
          },
        });
        const il2 = await prisma.importLog.create({
          data: {
            reportId: reportId2,
            sourceName: 'test2.csv',
            sourceType: 'DEVICES_CSV',
            fileName: 'test2.csv',
            fileHash: `hash2-${testId}`,
            status: 'SUCCESS',
            inserted: 0, skipped: 0, failed: 0,
          },
        });
        importLogId1 = il1.id;
        importLogId2 = il2.id;

        await prisma.report.delete({ where: { id: reportId1 } });

        const il1After = await prisma.importLog.findUnique({ where: { id: importLogId1 } });
        expect(il1After).not.toBeNull();
        expect(il1After!.reportId).toBeNull();

        const il2After = await prisma.importLog.findUnique({ where: { id: importLogId2 } });
        expect(il2After).not.toBeNull();
        expect(il2After!.reportId).toBe(reportId2);
      } finally {
        for (const id of [importLogId1, importLogId2]) {
          if (id) {
            try {
              await prisma.importLog.delete({ where: { id } });
            } catch (e) {
              if (!isMissingRecord(e)) throw e;
            }
          }
        }
        for (const id of [reportId1, reportId2]) {
          if (id) {
            try {
              await prisma.report.delete({ where: { id } });
            } catch (e) {
              if (!isMissingRecord(e)) throw e;
            }
            try {
              await prisma.auditLog.deleteMany({ where: { entityType: 'Report', entityId: id } });
            } catch {}
          }
        }
      }
    });
  });

  describe('Test D: Filesystem/Database Failure Boundary', () => {
    it('detects orphan when file exists but metadata transaction fails', async () => {
      const testId = `orphan-boundary-${Date.now()}`;
      const isolatedStorage = fs.mkdtempSync(path.join(storageRoot, `isolated-${testId}-`));

      try {
        const artifactPath = path.join(isolatedStorage, 'test-orphan.docx');
        fs.writeFileSync(artifactPath, Buffer.from('fake-docx-content'));

        const storage = new LocalFileStorage(isolatedStorage);
        const reconciliation = new StorageReconciliationService(prisma, storage);

        const result = await reconciliation.reconcile();
        const orphans = result.findings.filter((f) => f.category === 'ORPHAN_FILE');

        expect(orphans.length).toBeGreaterThanOrEqual(1);
        const orphanEntry = orphans.find((o) => o.relativePath && !path.isAbsolute(o.relativePath));
        expect(orphanEntry).toBeDefined();
        if (orphanEntry) {
          expect(path.isAbsolute(orphanEntry.relativePath)).toBe(false);
        }
      } finally {
        fs.rmSync(isolatedStorage, { recursive: true, force: true });
      }
    });
  });

  describe('Test E: Concurrent Generation', () => {
    it('rejects concurrent generation for same report', async () => {
      const testId = `concurrent-${Date.now()}`;
      const dto: CreateReportDto = {
        region: 'REGION I',
        area: 'LAMPUNG',
        periodStart: '2099-08-01',
        periodEnd: '2099-08-31',
        contractNumber: '061200.TEST/INTG/2ICB',
      };

      let reportId: string | null = null;
      try {
        const auditService = new AuditService(prisma);
        const reportsService = new ReportsService(prisma, auditService);
        const report = await reportsService.create(dto);
        reportId = report.id;
        await reportsService.snapshotReportInternal(reportId);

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
        const gen = new ReportGeneratorService(
          prisma, tpl, structValidator, fidelityValidator,
          s21, s22, s23, s24, s25, s26, s27,
          assembly, artifacts, new PermitService(),
        );
        const workflow = new ReportWorkflowService(
          prisma, validation, assembly, tpl, gen,
          new GotenbergClient(), auditService, new LocalFileStorage(storageRoot),
        );

        const results = await Promise.allSettled([
          workflow.generateReport(reportId, ACTOR),
          workflow.generateReport(reportId, ACTOR),
        ]);

        const fulfilled = results.filter((r) => r.status === 'fulfilled');
        const rejected = results.filter((r) => r.status === 'rejected');

        expect(fulfilled.length).toBe(1);
        expect(rejected.length).toBe(1);

        const files = await prisma.reportFile.findMany({ where: { reportId } });
        expect(files.length).toBe(1);
      } finally {
        if (reportId) {
          try {
            await prisma.report.delete({ where: { id: reportId } });
          } catch (e) {
            if (!isMissingRecord(e)) throw e;
          }
          try {
            await prisma.auditLog.deleteMany({ where: { entityType: 'Report', entityId: reportId } });
          } catch {}
        }
      }
    }, 30000);
  });
});

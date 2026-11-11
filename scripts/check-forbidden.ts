/**
 * LEGACY manual tool — moved out of `test/` in Phase 2C so it is never
 * mistaken for a Jest test. It is NOT runnable in its current form: it
 * constructs `ReportGeneratorService` with the pre-Phase-2A signature (generator
 * collaborators were reordered/extended in Phase 2A). Kept for reference only;
 * the forbidden-string coverage lives in
 * `test/integration-report-generation.spec.ts`.
 */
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
import { DocxStructureValidator } from '../src/report-generator/validation/docx-structure.validator';
import { DocxFidelityValidator } from '../src/report-generator/validation/docx-fidelity.validator';
import { LocalFileStorage } from '../src/storage/file-storage';
import { AuthActor } from '../src/audit/audit-actions';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

function fakePrisma(devices: any[], report: any, files: any[] = []) {
  const store = { devices, report, files: [...files], reportDevices: devices.map((d, i) => ({
    id: `rd${i}`, reportId: report.id, deviceId: `d${i}`,
    aliasRaw: d.aliasRaw, aliasNormalized: d.aliasRaw.trim().replace(/\s+/g, ' '),
    serialNumberRaw: d.serialNumber, subscribeNumberRaw: d.subscribeNumber, gsmNumberRaw: d.gsmNumber,
    imei1Raw: d.imei1, imei2Raw: d.imei2, locationRaw: d.location, radioTypeRaw: d.radioType,
    groupingChannelRaw: null, snapshotAt: new Date('2026-09-20'),
  })) };
  return {
    report: {
      findUnique: async ({ where }: any) => {
        if (where.id !== report.id) return null;
        return report;
      },
      findMany: async () => [report],
      update: async ({ where, data }: any) => {
        if (where.id !== report.id) throw new Error('not found');
        Object.assign(report, data);
        return report;
      },
    },
    reportDevice: {
      findMany: async ({ where }: any) => {
        if (where.reportId !== report.id) return [];
        return store.reportDevices;
      },
      deleteMany: async () => { store.reportDevices = []; },
      createMany: async ({ data }: any) => { store.reportDevices.push(...data); },
    },
    reportFile: {
      findMany: async ({ where }: any) => store.files.filter(f => !where.reportId || f.reportId === where.reportId),
      findFirst: async ({ where }: any) => store.files.find(f => f.reportId === where.reportId && (!where.id || f.id === where.id)) || null,
      findUnique: async ({ where }: any) => store.files.find(f => f.id === where.id) || null,
      create: async ({ data }: any) => {
        const rec = { id: `rf${store.files.length + 1}`, ...data, createdAt: new Date() };
        store.files.push(rec);
        return rec;
      },
    },
    device: {
      findMany: async () => devices,
      update: async ({ where, data }: any) => {
        const d = devices.find(x => x.id === where.id);
        if (d) Object.assign(d, data);
        return d;
      },
    },
  };
}

const ACTOR: AuthActor = { userId: 'u-admin-1', role: 'ADMIN', username: 'admin' };

async function run() {
  // Isolated temp storage root: never write into cwd/generated.
  const storageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rmars-checkforbidden-'));
  const prisma = fakePrisma([], {
    id: 'r-1',
    region: 'REGION I',
    area: 'LAMPUNG',
    periodStart: new Date('2026-08-21'),
    periodEnd: new Date('2026-09-20'),
    createdAt: new Date(),
    updatedAt: new Date(),
  }, []);
  const auditService = new AuditService(prisma);
  const reportsService = new ReportsService(prisma, auditService);
  const tpl = new DocxTemplateService();
  const assembly = new ReportAssemblyService(prisma);
  const gen = new ReportGeneratorService(prisma, tpl, assembly, new Section21Service(), new Section22Service(), new Section23Service(), new Section24Service(), new Section25Service(), new Section26Service(), new Section27Service(), assembly, new DocxStructureValidator(), new DocxFidelityValidator(), storageRoot);
  const workflow = new ReportWorkflowService(prisma, new ReportValidationService(prisma), assembly, tpl, gen, new GotenbergClient(), auditService, new LocalFileStorage(storageRoot));

  try {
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

    const checks: any = {
      '2025-02-20': docXml.includes('2025-02-20'),
      'sharepoint.example.com': docXml.includes('sharepoint.example.com'),
      'example.com/sample_url': docXml.includes('example.com/sample_url'),
      '0000175': docXml.includes('0000175'),
      'Jawal Rencana': docXml.includes('Jawal Rencana'),
      'Compiring Usage Wifi': docXml.includes('Compiring Usage Wifi'),
    };

    console.log('=== Forbidden String Checks (must be false) ===');
    for (const [key, val] of Object.entries(checks)) {
      console.log(`${key.padEnd(30)}: ${val}`);
    }
  } finally {
    // Only the exact temp dir created above is removed.
    fs.rmSync(storageRoot, { recursive: true, force: true });
  }
}

run().catch(console.error);

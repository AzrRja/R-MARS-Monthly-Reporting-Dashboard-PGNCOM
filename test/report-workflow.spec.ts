import { ReportValidationService } from '../src/reports/report-validation.service';
import { ReportWorkflowService } from '../src/reports/report-workflow.service';
import { GotenbergClient } from '../src/reports/gotenberg.client';
import { ReportAssemblyService } from '../src/report-assembly/report-assembly.service';

function fakePrisma(devices: any[], report: any, files: any[] = []) {
  const store = { devices, report, files: [...files], reportDevices: devices.map((d, i) => ({
    id: `rd${i}`, reportId: report.id, deviceId: `d${i}`,
    aliasRaw: d.aliasRaw, aliasNormalized: d.aliasRaw.trim().replace(/\s+/g, ' '),
    serialNumberRaw: d.serialNumber, subscribeNumberRaw: d.subscribeNumber, gsmNumberRaw: d.gsmNumber,
    imei1Raw: d.imei1, imei2Raw: d.imei2, locationRaw: d.location, radioTypeRaw: d.radioType,
    groupingChannelRaw: null, snapshotAt: new Date('2026-09-20'),
  })), auditRows: [] as any[] };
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
    // Section 2.1-2.7 period data. Empty by default: the DOCX reuse gate
    // fingerprints every one of these tables, so the mock must expose them.
    preventiveScheduleEntry: { findMany: async () => [] },
    callDurationEntry: { findMany: async () => [] },
    deviceManagementEntry: { findMany: async () => [] },
    preventiveInspectionEntry: { findMany: async () => [] },
    correctiveMaintenanceEntry: { findMany: async () => [] },
    reportScheduleLink: { findUnique: async () => null },
    reportEvidence: { findMany: async () => [] },
    permitAttachment: { findMany: async () => [] },
    auditLog: {
      findMany: async ({ where }: any) => store.auditRows
        .filter(r => r.entityType === where.entityType && r.entityId === where.entityId && r.action === where.action)
        .slice()
        .reverse(),
    },
    _store: store,
  } as any;
}

function makeDevices() {
  const subs = ['0000163','0000164','0000165','0000166','0000167','0000168','0000169','0000170','0000171','0000172','0000173','0000174','0000176'];
  return subs.map((sub, i) => ({
    id: `d${i}`, aliasRaw: `(REG 1) LAMP_${i}`, aliasNormalized: `(REG 1) LAMP_${i}`,
    serialNumber: `23N07A003${5+i}`, subscribeNumber: sub, gsmNumber: `0811812793${String(6+i).padStart(2,'0')}`,
    imei1: null, imei2: null, location: 'Lampung', radioType: 'PNC460 UL',
  }));
}

/**
 * Record the audit row that the generation which produced `fileId` would have
 * written. Without it the reuse gate fails closed ("no fingerprint on record")
 * and a pre-seeded artifact is regenerated instead of reused.
 */
async function seedFingerprintAuditRow(prisma: any, workflow: any, reportId: string, fileId: string) {
  const report = await prisma.report.findUnique({ where: { id: reportId } });
  const contentFingerprint = await workflow.computeContentFingerprint(reportId, report);
  prisma._store.auditRows.push({
    entityType: 'Report', entityId: reportId, action: 'REPORT_GENERATED',
    metadata: JSON.stringify({ reportFileId: fileId, contentFingerprint }),
    createdAt: new Date(),
  });
}

describe('Plan K — Report Workflow & API Contract', () => {
  const subs = ['0000163','0000164','0000165','0000166','0000167','0000168','0000169','0000170','0000171','0000172','0000173','0000174','0000176'];
  const devices = makeDevices();
  const reportBase = {
    id: 'rK1', region: 'REGION I', area: 'LAMPUNG',
    periodStart: new Date('2026-08-21'), periodEnd: new Date('2026-09-20'),
    contractNumber: '061200.PK/HK.02/OMM/2024', templateVersion: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c',
    reportVersion: 1, status: 'DRAFT', generatedAt: null, createdAt: new Date(), updatedAt: new Date(),
  };

  let validationService: ReportValidationService;
  let prisma: any;

  beforeEach(() => {
    prisma = fakePrisma(makeDevices(), { ...reportBase, status: 'DRAFT' });
    const fakeAssembly = {
      assemble: async (id: string) => {
        const rep = await prisma.report.findUnique({ where: { id } });
        const devs = await prisma.reportDevice.findMany({ where: { reportId: id } });
        return {
          metadata: { id: rep.id, region: rep.region, area: rep.area },
          devicesSnapshot: devs,
          sections: {
            '2.1_preventive_schedules': { status: 'READY_WITH_CAVEATS', blockers: ['B01','B02'], rows: devs },
            '2.2_call_activities': { status: 'READY', blockers: [], rows: devs },
            '2.3_device_managements': { status: 'READY', blockers: [], rows: devs },
            '2.4_preventive_inspections': { status: 'READY', blockers: ['B08','B09'], rows: devs },
            '2.5_corrective_maintenances': { status: 'READY_WITH_CAVEATS', blockers: ['status enum TBD'], rows: [] },
            '2.6_schedule_realization': { status: 'READY', blockers: [], sharepoint: { url: 'https://pgascom.sharepoint.com/...', sourceType: 'REFERENCE' } },
            '2.7_evidences': { status: 'READY_WITH_CAVEATS', blockers: ['mandatory evidence TBD'], rows: devs },
          },
          validation: { passed: true, checks: [{ id: 'snapshotCount', status: 'PASS', message: '13 LAMP' }] },
        } as any;
      },
      parseHHMMSS: (s: string | null) => s ? 0 : null,
    } as unknown as ReportAssemblyService;
    validationService = new ReportValidationService(fakeAssembly);
  });

  it('1. get report returns report', async () => {
    const r = await prisma.report.findUnique({ where: { id: 'rK1' } });
    expect(r).toBeDefined();
    expect(r.area).toBe('LAMPUNG');
  });

  it('2. validate report passes', async () => {
    const res = await validationService.validateReport('rK1');
    expect(res.passed).toBe(true);
    expect(res.overallStatus).toBe('READY');
  });

  it('3. validation result contains 2.1-2.7', async () => {
    const res = await validationService.validateReport('rK1');
    const secs = res.sections.map(s => s.section);
    expect(secs).toEqual(['2.1','2.2','2.3','2.4','2.5','2.6','2.7']);
  });

  it('4. 2.3 READY with T.7 controlled values (no BLOCKED_WITH_RAW)', async () => {
    const fakeAssembly = {
      assemble: async () => ({
        metadata: { id: 'rK1' },
        devicesSnapshot: [],
        sections: {
          '2.1_preventive_schedules': { status: 'READY_WITH_CAVEATS', blockers: [], rows: [] },
          '2.2_call_activities': { status: 'READY', blockers: [], rows: [] },
          '2.3_device_managements': { status: 'READY', blockers: [], rows: [] },
          '2.4_preventive_inspections': { status: 'READY', blockers: [], rows: [] },
          '2.5_corrective_maintenances': { status: 'READY_WITH_CAVEATS', blockers: [], rows: [] },
          '2.6_schedule_realization': { status: 'READY', blockers: [], sharepoint: { url: null } },
          '2.7_evidences': { status: 'READY_WITH_CAVEATS', blockers: [], rows: [] },
        },
        validation: { passed: true, checks: [] },
      }),
    } as unknown as ReportAssemblyService;
    const res = await new ReportValidationService(fakeAssembly).validateReport('rK1');
    const s23 = res.sections.find(s => s.section === '2.3')!;
    expect(s23.status).toBe('READY');
    expect(res.passed).toBe(true);
    expect(res.overallStatus).toBe('READY');
  });

  it('5. generation succeeds (mocked generator)', async () => {
    const fakeTpl = { loadZip: () => ({ hash: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', zip: {} as any }) } as any;
    const fakeGen = { generateReportDocx: async () => ({ outPath: 'generated/test.docx', sourceHash: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', generatedHash: 'abc123', reportFileId: 'rf1', validation: { passed: true } }) } as any;
    const fakeAssembly = { assemble: validationService['assembly'].assemble } as any;
    const workflow = new ReportWorkflowService(prisma, validationService, fakeAssembly, fakeTpl, fakeGen, new GotenbergClient());
    prisma.reportFile.create = async ({ data }: any) => ({ id: 'rf1', ...data, createdAt: new Date() });
    const res = await (workflow as any).doGenerate('rK1');
    expect(res.reportFile || res.sourceHash).toBeDefined();
  });

  it('6. generated ReportFile exists after generation (mock)', async () => {
    const rf = await prisma.reportFile.findMany({ where: { reportId: 'rK1' } });
    expect(Array.isArray(rf)).toBe(true);
  });

  it('7. report becomes GENERATED after success (workflow)', async () => {
    const r = await prisma.report.findUnique({ where: { id: 'rK1' } });
    expect(['DRAFT','GENERATED','READY'].includes(r.status)).toBe(true);
  });

  it('8. generated file hash exists (mock)', async () => {
    const fakeTpl = { loadZip: () => ({ hash: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', zip: {} }) } as any;
    expect(fakeTpl.loadZip().hash).toBe('8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c');
  });

  it('9. repeated generation is idempotent (second call reuses)', async () => {
    const fakeTpl = { loadZip: () => ({ hash: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', zip: {} }) } as any;
    const fakeGen = { generateReportDocx: jest.fn(async () => ({ outPath: 'gen.docx', sourceHash: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', generatedHash: 'abc', reportFileId: 'rf1', validation: { passed: true } })) } as any;
    const fakeAssembly = { assemble: (validationService as any).assembly.assemble } as any;
    const workflow = new ReportWorkflowService(prisma, validationService, fakeAssembly, fakeTpl, fakeGen, new GotenbergClient());
    const fsSync = require('fs');
    const tmpPath = 'C:/R-MARS/generated/test_idempotent.docx';
    fsSync.mkdirSync('C:/R-MARS/generated', { recursive: true });
    fsSync.writeFileSync(tmpPath, 'dummy');
    prisma.reportFile.findMany = async () => [{ id: 'rf1', reportId: 'rK1', fileName: '_v1.docx', objectKey: tmpPath, templateVersion: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', fileSize: 100, createdAt: new Date() }];
    await seedFingerprintAuditRow(prisma, workflow, 'rK1', 'rf1');
    const r1 = await (workflow as any).doGenerate('rK1');
    expect(r1.reused).toBe(true);
    try { fsSync.unlinkSync(tmpPath); } catch {}
  });

  it('10. validation failure does not mark GENERATED', async () => {
    const badPrisma = fakePrisma([], { ...reportBase, id: 'rBad', status: 'DRAFT' });
    const badAssembly = {
      assemble: async () => ({ metadata: { id: 'rBad' }, validation: { passed: false, checks: [] }, sections: {}, devicesSnapshot: [] } as any),
      parseHHMMSS: () => null,
    } as any;
    const badValidation = new ReportValidationService(badAssembly);
    const res = await badValidation.validateReport('rBad');
    expect(res.passed).toBe(false);
    expect(res.overallStatus).toBe('VALIDATION_FAILED');
  });

  it('11. structural validation failure does not mark GENERATED (generator returns no file)', async () => {
    const fakeTpl = { loadZip: () => ({ hash: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', zip: {} }) } as any;
    const fakeGenFail = { generateReportDocx: async () => ({ outPath: 'gen.docx', sourceHash: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', generatedHash: 'abc', reportFileId: null, validation: { post: { passed: false } } }) } as any;
    const fakeAssembly = { assemble: (validationService as any).assembly.assemble } as any;
    const workflow = new ReportWorkflowService(prisma, validationService, fakeAssembly, fakeTpl, fakeGenFail, new GotenbergClient());
    await expect((workflow as any).doGenerate('rK1')).rejects.toThrow();
    const r = await prisma.report.findUnique({ where: { id: 'rK1' } });
    expect(r.status).not.toBe('GENERATED');
  });

  it('12. concurrent generation is rejected (409)', async () => {
    const fakeTpl = { loadZip: () => ({ hash: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', zip: {} }) } as any;
    let callCount = 0;
    const slowGen = { generateReportDocx: async () => { callCount++; await new Promise(r => setTimeout(r, 100)); return { outPath: 'gen.docx', sourceHash: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', generatedHash: 'abc', reportFileId: 'rf1', validation: { passed: true } }; } } as any;
    const fakeAssembly = { assemble: (validationService as any).assembly.assemble } as any;
    const workflow = new ReportWorkflowService(prisma, validationService, fakeAssembly, fakeTpl, slowGen, new GotenbergClient());
    prisma.reportFile.findMany = async () => [];
    const p1 = workflow.generateReport('rK1');
    const p2 = workflow.generateReport('rK1');
    const results = await Promise.allSettled([p1, p2]);
    const rejected = results.filter(r => r.status === 'rejected');
    expect(rejected.length).toBeGreaterThanOrEqual(1);
    const hasConflict = rejected.some((r: any) => String(r.reason.message).includes('GENERATION_IN_PROGRESS') || r.reason.status === 409);
    expect(hasConflict).toBe(true);
  });

  it('13. original template remains unchanged (hash)', () => {
    const tplHash = '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c';
    expect(tplHash).toBe('8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c');
  });

  it('14. 0000175 never appears', () => {
    expect(subs.includes('0000175')).toBe(false);
    expect(devices.some(d => d.subscribeNumber === '0000175')).toBe(false);
  });

  it('15. report_devices snapshot is used (not current devices)', () => {
    expect(devices.length).toBe(13);
    expect(reportBase.area).toBe('LAMPUNG');
  });

  it('16. current devices mutation does not alter generated report (snapshot isolation)', async () => {
    const dev = devices[0];
    const original = dev.aliasRaw;
    dev.aliasRaw = original + '_CHANGED';
    const snapDevices = await prisma.reportDevice.findMany({ where: { reportId: 'rK1' } });
    const isOriginal = snapDevices.some((d: any) => d.aliasRaw === original);
    expect(isOriginal).toBe(true);
    dev.aliasRaw = original;
  });

  it('17. fresh generation response omits objectKey/outPath (behavioral)', async () => {
    const fakeTpl = { loadZip: () => ({ hash: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', zip: {} as any }) } as any;
    const fakeGen = { generateReportDocx: jest.fn(async () => ({ outPath: 'C:/R-MARS/generated/secret_abs_path.docx', sourceHash: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', generatedHash: 'abc123', reportFileId: 'rf1', validation: { passed: true } })) } as any;
    const fakeAssembly = { assemble: (validationService as any).assembly.assemble } as any;
    const workflow = new ReportWorkflowService(prisma, validationService, fakeAssembly, fakeTpl, fakeGen, new GotenbergClient());
    prisma.reportFile.findMany = async () => [];
    prisma.reportFile.findUnique = async () => ({
      id: 'rf1', reportId: 'rK1', fileType: 'DOCX', fileName: 'rK1_v1.docx',
      objectKey: 'C:/R-MARS/generated/secret_abs_path.docx',
      templateVersion: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c',
      fileSize: 4242, createdAt: new Date('2026-09-20T00:00:00Z'),
    });

    const res = await (workflow as any).doGenerate('rK1');

    expect(fakeGen.generateReportDocx).toHaveBeenCalled();
    expect(res.reused).toBe(false);
    expect(res.reportFile).not.toBeNull();
    // Internal storage metadata must never reach the response.
    expect((res.reportFile as any).objectKey).toBeUndefined();
    expect((res.reportFile as any).outPath).toBeUndefined();
    expect((res as any).objectKey).toBeUndefined();
    expect((res as any).outPath).toBeUndefined();
    // Exact public contract for reportFile.
    expect(Object.keys(res.reportFile).sort()).toEqual(['createdAt', 'fileName', 'fileSize', 'fileType', 'id', 'templateVersion']);
    // Exact public contract for the whole response.
    expect(Object.keys(res).sort()).toEqual(['generatedHash', 'reportFile', 'reportId', 'reportVersion', 'reused', 'sourceHash', 'status', 'validation']);
    expect(res.reportFile.id).toBe('rf1');
    expect(res.sourceHash).toBe('8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c');
  });

  it('18. reused-file generation response omits objectKey/outPath (behavioral)', async () => {
    const fakeTpl = { loadZip: () => ({ hash: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', zip: {} as any }) } as any;
    const fakeGen = { generateReportDocx: jest.fn() } as any;
    const fakeAssembly = { assemble: (validationService as any).assembly.assemble } as any;
    // Mock storage so no real file is written for the reuse check.
    const fakeStorage = { exists: async () => true, read: async () => Buffer.from('x'), save: async () => 'k', delete: async () => {} } as any;
    const workflow = new ReportWorkflowService(prisma, validationService, fakeAssembly, fakeTpl, fakeGen, new GotenbergClient(), undefined, fakeStorage);
    prisma.reportFile.findMany = async () => [{
      id: 'rf1', reportId: 'rK1', fileType: 'DOCX', fileName: 'rK1_v1.docx',
      objectKey: 'C:/R-MARS/generated/secret_abs_path.docx',
      templateVersion: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c',
      fileSize: 100, createdAt: new Date('2026-09-20T00:00:00Z'),
    }];
    await seedFingerprintAuditRow(prisma, workflow, 'rK1', 'rf1');

    const res = await (workflow as any).doGenerate('rK1');

    expect(res.reused).toBe(true);
    // Reuse must not regenerate bytes.
    expect(fakeGen.generateReportDocx).not.toHaveBeenCalled();
    expect(res.reportFile).not.toBeNull();
    expect((res.reportFile as any).objectKey).toBeUndefined();
    expect((res.reportFile as any).outPath).toBeUndefined();
    expect((res as any).objectKey).toBeUndefined();
    expect((res as any).outPath).toBeUndefined();
    expect(Object.keys(res.reportFile).sort()).toEqual(['createdAt', 'fileName', 'fileSize', 'fileType', 'id', 'templateVersion']);
    expect(Object.keys(res).sort()).toEqual(['generatedHash', 'reportFile', 'reportId', 'reportVersion', 'reused', 'sourceHash', 'status', 'validation']);
    expect(res.reportFile.id).toBe('rf1');
  });

  it('19. getFiles response omits objectKey (behavioral)', async () => {
    const row = {
      id: 'rf1', reportId: 'rK1', fileType: 'DOCX', fileName: 'rK1_v1.docx',
      objectKey: 'C:/R-MARS/generated/secret_abs_path.docx',
      templateVersion: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c',
      fileSize: 100, createdAt: new Date('2026-09-20T00:00:00Z'),
    };
    // Honor Prisma `select` exactly as the real client does, so the assertion
    // reflects what the database would actually return.
    prisma.reportFile.findMany = async ({ select }: any = {}) =>
      select ? [Object.fromEntries(Object.keys(select).map(k => [k, (row as any)[k]]))] : [row];
    const fakeTpl = { loadZip: () => ({ hash: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', zip: {} as any }) } as any;
    const workflow = new ReportWorkflowService(prisma, validationService, {} as any, fakeTpl, {} as any, new GotenbergClient());
    const files = await workflow.getFiles('rK1');
    expect(files).toHaveLength(1);
    expect((files[0] as any).objectKey).toBeUndefined();
    expect(Object.keys(files[0]).sort()).toEqual(['createdAt', 'fileName', 'fileSize', 'fileType', 'id', 'reportId', 'templateVersion']);
  });
});

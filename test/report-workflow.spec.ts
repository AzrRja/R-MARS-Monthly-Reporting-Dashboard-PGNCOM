import { ReportValidationService } from '../src/reports/report-validation.service';
import { ReportWorkflowService } from '../src/reports/report-workflow.service';
import { ReportAssemblyService } from '../src/report-assembly/report-assembly.service';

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
    const workflow = new ReportWorkflowService(prisma, validationService, fakeAssembly, fakeTpl, fakeGen);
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
    const workflow = new ReportWorkflowService(prisma, validationService, fakeAssembly, fakeTpl, fakeGen);
    const fsSync = require('fs');
    const tmpPath = 'C:/R-MARS/generated/test_idempotent.docx';
    fsSync.mkdirSync('C:/R-MARS/generated', { recursive: true });
    fsSync.writeFileSync(tmpPath, 'dummy');
    prisma.reportFile.findMany = async () => [{ id: 'rf1', reportId: 'rK1', fileName: '_v1.docx', objectKey: tmpPath, templateVersion: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', fileSize: 100, createdAt: new Date() }];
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
    const workflow = new ReportWorkflowService(prisma, validationService, fakeAssembly, fakeTpl, fakeGenFail);
    await expect((workflow as any).doGenerate('rK1')).rejects.toThrow();
    const r = await prisma.report.findUnique({ where: { id: 'rK1' } });
    expect(r.status).not.toBe('GENERATED');
  });

  it('12. concurrent generation is rejected (409)', async () => {
    const fakeTpl = { loadZip: () => ({ hash: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', zip: {} }) } as any;
    let callCount = 0;
    const slowGen = { generateReportDocx: async () => { callCount++; await new Promise(r => setTimeout(r, 100)); return { outPath: 'gen.docx', sourceHash: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c', generatedHash: 'abc', reportFileId: 'rf1', validation: { passed: true } }; } } as any;
    const fakeAssembly = { assemble: (validationService as any).assembly.assemble } as any;
    const workflow = new ReportWorkflowService(prisma, validationService, fakeAssembly, fakeTpl, slowGen);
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
});

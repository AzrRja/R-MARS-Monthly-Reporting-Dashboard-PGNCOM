import { ReportDataService } from '../src/report-data/report-data.service';

const ACTOR = { userId: 'u-admin-1', role: 'ADMIN', username: 'admin' };
const RD = { id: 'rd1', reportId: 'r1', aliasRaw: 'A1', locationRaw: 'Lampung' };
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 10, 0, 0, 0, 20, 8, 2, 0, 0, 0]);

type Store = { reportDevice: any[]; reportEvidence: any[]; auditLog: any[] };

function makeStore(): Store {
  return { reportDevice: [{ ...RD }], reportEvidence: [], auditLog: [] };
}

function file(name: string, buf: Buffer, mime = 'image/png'): Express.Multer.File {
  return { originalname: name, mimetype: mime, size: buf.length, buffer: buf } as unknown as Express.Multer.File;
}

function fakePrisma(store: Store) {
  return {
    reportDevice: {
      findUnique: async ({ where }: any) => store.reportDevice.find((r) => r.id === where.id) || null,
    },
    reportEvidence: {
      findFirst: async ({ where }: any) =>
        store.reportEvidence.find((r) => Object.entries(where).every(([k, v]) => (r as any)[k] === v)) || null,
      findMany: async ({ where }: any = {}) =>
        store.reportEvidence.filter((r) => Object.entries(where).every(([k, v]) => (r as any)[k] === v)),
      create: async ({ data }: any) => { const rec = { id: `e${store.reportEvidence.length + 1}`, ...data }; store.reportEvidence.push(rec); return { ...rec }; },
      update: async ({ where, data }: any) => {
        const rec = store.reportEvidence.find((r) => r.id === where.id);
        Object.assign(rec, data);
        return { ...rec };
      },
      findUnique: async ({ where }: any) => store.reportEvidence.find((r) => r.id === where.id) || null,
      delete: async ({ where }: any) => {
        const i = store.reportEvidence.findIndex((r) => r.id === where.id);
        return store.reportEvidence.splice(i, 1)[0];
      },
    },
    auditLog: { create: async ({ data }: any) => { const rec = { id: `a${store.auditLog.length + 1}`, ...data }; store.auditLog.push(rec); return rec; } },
  } as any;
}

function svc(store: Store) {
  const prisma = fakePrisma(store);
  const audit = { record: async (input: any) => { const rec = { id: `a${store.auditLog.length + 1}`, ...input }; store.auditLog.push(rec); return rec; } };
  return new ReportDataService(prisma, audit as any);
}

function slot(store: Store, type: string) {
  return store.reportEvidence.find((r) => r.reportDeviceId === 'rd1' && r.evidenceType === type);
}

describe('PLAN T.3 — Per-evidence photo isolation (10-case matrix)', () => {
  test('TEST 1: upload Battery — WLAN/GSM empty', async () => {
    const store = makeStore();
    await svc(store).uploadEvidence('r1', 'rd1', 'BATTERY', file('b.png', PNG), ACTOR);
    expect(slot(store, 'BATTERY')?.fileName).toBe('b.png');
    expect(slot(store, 'WLAN')).toBeUndefined();
    expect(slot(store, 'GSM')).toBeUndefined();
  });

  test('TEST 2: upload WLAN — Battery unchanged, GSM empty', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', file('b.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', file('w.png', PNG), ACTOR);
    expect(slot(store, 'BATTERY')?.fileName).toBe('b.png');
    expect(slot(store, 'WLAN')?.fileName).toBe('w.png');
    expect(slot(store, 'GSM')).toBeUndefined();
  });

  test('TEST 3: upload GSM — others unchanged', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', file('b.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', file('w.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'GSM', file('g.png', PNG), ACTOR);
    expect(slot(store, 'BATTERY')?.fileName).toBe('b.png');
    expect(slot(store, 'WLAN')?.fileName).toBe('w.png');
    expect(slot(store, 'GSM')?.fileName).toBe('g.png');
  });

  test('TEST 4: replace Battery — only Battery changes (+REPLACED audit)', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', file('b.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', file('w.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'GSM', file('g.png', PNG), ACTOR);
    const out = await s.uploadEvidence('r1', 'rd1', 'BATTERY', file('d.png', PNG), ACTOR) as any;
    expect(out.replaced).toBe(true);
    expect(slot(store, 'BATTERY')?.fileName).toBe('d.png');
    expect(slot(store, 'WLAN')?.fileName).toBe('w.png');
    expect(slot(store, 'GSM')?.fileName).toBe('g.png');
    expect(store.reportEvidence.filter((r) => r.evidenceType === 'BATTERY')).toHaveLength(1);
    expect(store.auditLog.some((a) => a.action === 'REPORT_EVIDENCE_REPLACED')).toBe(true);
  });

  test('TEST 5: replace WLAN — others unchanged', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', file('d.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', file('w.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'GSM', file('g.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', file('e.png', PNG), ACTOR);
    expect(slot(store, 'BATTERY')?.fileName).toBe('d.png');
    expect(slot(store, 'WLAN')?.fileName).toBe('e.png');
    expect(slot(store, 'GSM')?.fileName).toBe('g.png');
  });

  test('TEST 6: delete GSM — others remain, GSM empty', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', file('d.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', file('e.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'GSM', file('g.png', PNG), ACTOR);
    await s.deleteEvidence('r1', slot(store, 'GSM').id, ACTOR);
    expect(slot(store, 'BATTERY')?.fileName).toBe('d.png');
    expect(slot(store, 'WLAN')?.fileName).toBe('e.png');
    expect(slot(store, 'GSM')).toBeUndefined();
  });

  test('TEST 7: assembly maps Battery→Battery, WLAN→WLAN, GSM→GSM, no fallback', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', file('d.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', file('e.png', PNG), ACTOR);
    const { ReportAssemblyService } = await import('../src/report-assembly/report-assembly.service');
    const prisma: any = fakePrisma(store);
    prisma.report = { findUnique: async () => ({ id: 'r1', region: 'R', area: 'LAMPUNG', periodStart: new Date('2026-08-21'), periodEnd: new Date('2026-09-20'), contractNumber: null, templateVersion: 't', reportVersion: 1, status: 'DRAFT', generatedAt: null, reportDevices: [{ id: 'rd1', deviceId: 'd1', aliasRaw: 'A1', aliasNormalized: 'A1', serialNumberRaw: 'S', subscribeNumberRaw: '0000163', gsmNumberRaw: null, imei1Raw: null, imei2Raw: null, locationRaw: 'L', radioTypeRaw: 'P', groupingChannelRaw: null, snapshotAt: new Date() }], permitAttachments: [], reportFiles: [] }) };
    (prisma as any).preventiveScheduleEntry = { findMany: async () => [] };
    (prisma as any).callDurationEntry = { findMany: async () => [] };
    (prisma as any).deviceManagementEntry = { findMany: async () => [] };
    (prisma as any).preventiveInspectionEntry = { findMany: async () => [] };
    (prisma as any).correctiveMaintenanceEntry = { findMany: async () => [] };
    (prisma as any).reportScheduleLink = { findUnique: async () => null };
    (prisma as any).reportEvidence = { findMany: async () => store.reportEvidence };
    const data = await new ReportAssemblyService(prisma).assemble('r1');
    const row = data.sections['2.7_evidences'].rows[0];
    expect(row.batteryRef).toBeTruthy();
    expect(row.wlanRef).toBeTruthy();
    expect(row.gsmRef).toBeNull();
  });

  test('TEST 8: cross-report evidence access blocked', async () => {
    const store = makeStore();
    await svc(store).uploadEvidence('r1', 'rd1', 'BATTERY', file('b.png', PNG), ACTOR);
    const id = slot(store, 'BATTERY').id;
    await expect(svc(store).deleteEvidence('other-report', id, ACTOR)).rejects.toThrow();
  });

  test('TEST 9: viewer upload blocked at controller RBAC (source inspection)', () => {
    const src = require('fs').readFileSync('src/report-data/report-data.controller.ts', 'utf-8');
    expect(src).toContain("@Post('2.7/:reportDeviceId/evidence')");
    expect(src).toContain("@Roles('ADMIN', 'PIC')");
  });

  test('TEST 10: wrong evidenceType rejected', async () => {
    const store = makeStore();
    await expect(svc(store).uploadEvidence('r1', 'rd1', 'CAMERA', file('b.png', PNG), ACTOR)).rejects.toThrow();
    await expect(svc(store).uploadEvidence('r1', 'rd1', '', file('b.png', PNG), ACTOR)).rejects.toThrow();
  });
});

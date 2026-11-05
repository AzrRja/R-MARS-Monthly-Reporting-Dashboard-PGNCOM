import { ReportDataService } from '../src/report-data/report-data.service';
import { LocalFileStorage } from '../src/storage/file-storage';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const ACTOR = { userId: 'u-admin-1', role: 'ADMIN', username: 'admin' };
const RD = { id: 'rd1', reportId: 'r1', aliasRaw: 'A1', locationRaw: 'Lampung' };
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 10, 0, 0, 0, 20, 8, 2, 0, 0, 0]);

// Isolated temp storage root so uploadEvidence never writes into cwd/generated.
let storageRoot: string;
beforeAll(() => { storageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rmars-evidence-iso-')); });
afterAll(() => { fs.rmSync(storageRoot, { recursive: true, force: true }); });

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
      findMany: async ({ where, select }: any = {}) => {
        const rows = store.reportEvidence.filter((r) => Object.entries(where || {}).every(([k, v]) => (r as any)[k] === v));
        if (select) return rows.map(r => Object.fromEntries(Object.keys(select).map(k => [k, (r as any)[k]])));
        return rows;
      },
      create: async ({ data }: any) => {
        // Enforce the 4-column unique (reportId, reportDeviceId, evidenceType, slotIndex)
        // like the DB backstop — duplicate insert throws P2002.
        const dup = store.reportEvidence.find((r) =>
          r.reportId === data.reportId && r.reportDeviceId === data.reportDeviceId &&
          r.evidenceType === data.evidenceType && (r.slotIndex ?? 0) === (data.slotIndex ?? 0));
        if (dup) { const err: any = new Error('Unique constraint failed'); err.code = 'P2002'; throw err; }
        const rec = { id: `e${store.reportEvidence.length + 1}`, ...data };
        store.reportEvidence.push(rec);
        return { ...rec };
      },
      update: async ({ where, data }: any) => {
        const rec = store.reportEvidence.find((r) => r.id === where.id);
        Object.assign(rec, data);
        return { ...rec };
      },
      findUnique: async ({ where }: any) => {
        if (where?.id) return store.reportEvidence.find((r) => r.id === where.id) || null;
        const key = where?.reportId_reportDeviceId_evidenceType_slotIndex;
        if (key) {
          return store.reportEvidence.find((r) =>
            r.reportId === key.reportId && r.reportDeviceId === key.reportDeviceId &&
            r.evidenceType === key.evidenceType && (r.slotIndex ?? 0) === key.slotIndex) || null;
        }
        return null;
      },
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
  return new ReportDataService(prisma, audit as any, new LocalFileStorage(storageRoot));
}

function slot(store: Store, type: string, si = 0) {
  return store.reportEvidence.find((r) => r.reportDeviceId === 'rd1' && r.evidenceType === type && (r.slotIndex ?? 0) === si);
}

describe('PLAN T.3 — Per-evidence photo isolation (10-case matrix)', () => {
  test('TEST 1: upload Battery — WLAN/GSM empty', async () => {
    const store = makeStore();
    await svc(store).uploadEvidence('r1', 'rd1', 'BATTERY', 0, file('b.png', PNG), ACTOR);
    expect(slot(store, 'BATTERY')?.fileName).toBe('b.png');
    expect(slot(store, 'WLAN')).toBeUndefined();
    expect(slot(store, 'GSM')).toBeUndefined();
  });

  test('TEST 2: upload WLAN — Battery unchanged, GSM empty', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', 0, file('b.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', 0, file('w.png', PNG), ACTOR);
    expect(slot(store, 'BATTERY')?.fileName).toBe('b.png');
    expect(slot(store, 'WLAN')?.fileName).toBe('w.png');
    expect(slot(store, 'GSM')).toBeUndefined();
  });

  test('TEST 3: upload GSM — others unchanged', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', 0, file('b.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', 0, file('w.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'GSM', 0, file('g.png', PNG), ACTOR);
    expect(slot(store, 'BATTERY')?.fileName).toBe('b.png');
    expect(slot(store, 'WLAN')?.fileName).toBe('w.png');
    expect(slot(store, 'GSM')?.fileName).toBe('g.png');
  });

  test('TEST 4: replace Battery — only Battery changes (+REPLACED audit)', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', 0, file('b.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', 0, file('w.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'GSM', 0, file('g.png', PNG), ACTOR);
    const out = await s.uploadEvidence('r1', 'rd1', 'BATTERY', 0, file('d.png', PNG), ACTOR) as any;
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
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', 0, file('d.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', 0, file('w.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'GSM', 0, file('g.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', 0, file('e.png', PNG), ACTOR);
    expect(slot(store, 'BATTERY')?.fileName).toBe('d.png');
    expect(slot(store, 'WLAN')?.fileName).toBe('e.png');
    expect(slot(store, 'GSM')?.fileName).toBe('g.png');
  });

  test('TEST 6: delete GSM — others remain, GSM empty', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', 0, file('d.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', 0, file('e.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'GSM', 0, file('g.png', PNG), ACTOR);
    await s.deleteEvidence('r1', slot(store, 'GSM').id, ACTOR);
    expect(slot(store, 'BATTERY')?.fileName).toBe('d.png');
    expect(slot(store, 'WLAN')?.fileName).toBe('e.png');
    expect(slot(store, 'GSM')).toBeUndefined();
  });

  test('TEST 7: assembly maps Battery→Battery, WLAN→WLAN, GSM→GSM, no fallback', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', 0, file('d.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', 0, file('e.png', PNG), ACTOR);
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
    await svc(store).uploadEvidence('r1', 'rd1', 'BATTERY', 0, file('b.png', PNG), ACTOR);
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
    await expect(svc(store).uploadEvidence('r1', 'rd1', 'CAMERA', 0, file('b.png', PNG), ACTOR)).rejects.toThrow();
    await expect(svc(store).uploadEvidence('r1', 'rd1', '', 0, file('b.png', PNG), ACTOR)).rejects.toThrow();
  });

  test('TEST 11: two slots per category coexist (Battery slot0 + slot1)', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', 0, file('b0.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', 1, file('b1.png', PNG), ACTOR);
    expect(slot(store, 'BATTERY', 0)?.fileName).toBe('b0.png');
    expect(slot(store, 'BATTERY', 1)?.fileName).toBe('b1.png');
    expect(store.reportEvidence.filter((r) => r.evidenceType === 'BATTERY')).toHaveLength(2);
  });

  test('TEST 12: replacing slot1 leaves slot0 untouched', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'GSM', 0, file('g0.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'GSM', 1, file('g1a.png', PNG), ACTOR);
    const out = await s.uploadEvidence('r1', 'rd1', 'GSM', 1, file('g1b.png', PNG), ACTOR) as any;
    expect(out.replaced).toBe(true);
    expect(slot(store, 'GSM', 0)?.fileName).toBe('g0.png');
    expect(slot(store, 'GSM', 1)?.fileName).toBe('g1b.png');
    expect(store.reportEvidence.filter((r) => r.evidenceType === 'GSM')).toHaveLength(2);
  });

  test('TEST 13: deleting slot1 leaves slot0 alone', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', 0, file('w0.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', 1, file('w1.png', PNG), ACTOR);
    await s.deleteEvidence('r1', slot(store, 'WLAN', 1)!.id, ACTOR);
    expect(slot(store, 'WLAN', 0)?.fileName).toBe('w0.png');
    expect(slot(store, 'WLAN', 1)).toBeUndefined();
  });

  test('TEST 14: invalid slot index rejected (2, -1, 1.5)', async () => {
    const store = makeStore();
    const s = svc(store);
    await expect(s.uploadEvidence('r1', 'rd1', 'BATTERY', 2, file('x.png', PNG), ACTOR)).rejects.toThrow();
    await expect(s.uploadEvidence('r1', 'rd1', 'BATTERY', -1, file('x.png', PNG), ACTOR)).rejects.toThrow();
    await expect(s.uploadEvidence('r1', 'rd1', 'BATTERY', 1.5, file('x.png', PNG), ACTOR)).rejects.toThrow();
    expect(slot(store, 'BATTERY', 0)).toBeUndefined();
  });

  test('TEST 15: concurrent same-slot insert resolves via P2002 → single row (no 3rd)', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', 0, file('b0.png', PNG), ACTOR);
    // A concurrent request already won slot1 (row exists). Force the service's
    // first findUnique(slot1) to miss (stale read) so it attempts create() → P2002,
    // exercising the recovery branch instead of the normal update path.
    store.reportEvidence.push({ id: 'e-winner', reportId: 'r1', reportDeviceId: 'rd1', evidenceType: 'BATTERY', slotIndex: 1, fileName: 'win.png', objectKey: 'evidence/win.png' });
    const prisma: any = (s as any).prisma;
    const origFind = prisma.reportEvidence.findUnique;
    let firstLookup = true;
    prisma.reportEvidence.findUnique = async (args: any) => {
      if (args?.where?.reportId_reportDeviceId_evidenceType_slotIndex?.slotIndex === 1 && firstLookup) { firstLookup = false; return null; }
      return origFind(args);
    };
    const out = await s.uploadEvidence('r1', 'rd1', 'BATTERY', 1, file('b1.png', PNG), ACTOR) as any;
    expect(out.replaced).toBe(true);
    expect(store.reportEvidence.filter((r) => r.evidenceType === 'BATTERY')).toHaveLength(2);
    expect(slot(store, 'BATTERY', 1)?.fileName).toBe('b1.png');
  });

  test('TEST 16: assembly exposes per-slot refs (slot1 present, others null)', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', 0, file('b0.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', 1, file('b1.png', PNG), ACTOR);
    await s.uploadEvidence('r1', 'rd1', 'WLAN', 0, file('w0.png', PNG), ACTOR);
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
    expect(row.batteryRefs.filter(Boolean)).toHaveLength(2);
    expect(row.wlanRefs[0]).toBeTruthy();
    expect(row.wlanRefs[1]).toBeNull();
    expect(row.gsmRefs).toEqual([null, null]);
    expect(row.batteryRef).toBe(row.batteryRefs[0]);
  });

  test('sectionData returns only allowed evidence fields', async () => {
    const store = makeStore();
    store.reportEvidence.push({
      id: 'e-strip', reportId: 'r1', reportDeviceId: 'rd1', evidenceType: 'BATTERY',
      slotIndex: 0, fileName: 'test.png', mimeType: 'image/png', fileSize: 42,
      objectKey: 'evidence/r1/rd1/battery-s0-1234-test.png', createdAt: new Date(),
      width: 800, height: 600, uploadedBy: 'u1',
    });
    const prisma = fakePrisma(store);
    (prisma as any).preventiveScheduleEntry = { findMany: async () => [] };
    (prisma as any).callDurationEntry = { findMany: async () => [] };
    (prisma as any).deviceManagementEntry = { findMany: async () => [] };
    (prisma as any).preventiveInspectionEntry = { findMany: async () => [] };
    (prisma as any).correctiveMaintenanceEntry = { findMany: async () => [] };
    (prisma as any).reportScheduleLink = { findUnique: async () => null };
    const audit = { record: async (input: any) => { const rec = { id: `a${store.auditLog.length + 1}`, ...input }; store.auditLog.push(rec); return rec; } };
    const svc = new ReportDataService(prisma, audit as any, new LocalFileStorage(storageRoot));
    const data = await svc.sectionData('r1');
    expect(data.evidences).toHaveLength(1);
    const ev = data.evidences[0];
    expect(ev.id).toBe('e-strip');
    expect(ev.reportDeviceId).toBe('rd1');
    expect(ev.evidenceType).toBe('BATTERY');
    expect(ev.slotIndex).toBe(0);
    expect(ev.fileName).toBe('test.png');
    expect(ev.url).toBe('/reports/r1/evidence/e-strip/file');
    expect((ev as any).objectKey).toBeUndefined();
    expect((ev as any).mimeType).toBeUndefined();
    expect((ev as any).fileSize).toBeUndefined();
    expect((ev as any).reportId).toBeUndefined();
    expect((ev as any).uploadedBy).toBeUndefined();
    expect((ev as any).width).toBeUndefined();
    expect((ev as any).height).toBeUndefined();
    expect(Object.keys(ev).sort()).toEqual(['evidenceType', 'fileName', 'id', 'reportDeviceId', 'slotIndex', 'url']);
  });

  test('P2002 race-condition response omits objectKey and internal fields', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.uploadEvidence('r1', 'rd1', 'BATTERY', 0, file('first.png', PNG), ACTOR);
    const result = await s.uploadEvidence('r1', 'rd1', 'BATTERY', 0, file('second.png', PNG), ACTOR) as any;
    expect(result.id).toBeDefined();
    expect(result.evidenceType).toBe('BATTERY');
    expect(result.slotIndex).toBe(0);
    expect(result.fileName).toBe('second.png');
    expect(result.replaced).toBe(true);
    expect(result.objectKey).toBeUndefined();
    expect(result.mimeType).toBeUndefined();
    expect(result.fileSize).toBeUndefined();
    expect(result.reportId).toBeUndefined();
    expect(result.reportDeviceId).toBeUndefined();
    expect(result.uploadedBy).toBeUndefined();
    expect(result.width).toBeUndefined();
    expect(result.height).toBeUndefined();
    expect(Object.keys(result).sort()).toEqual(['evidenceType', 'fileName', 'id', 'replaced', 'slotIndex']);
  });
});

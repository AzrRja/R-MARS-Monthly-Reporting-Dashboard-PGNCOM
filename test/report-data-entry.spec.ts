import { ReportDataService } from '../src/report-data/report-data.service';
import { ReportAssemblyService } from '../src/report-assembly/report-assembly.service';
import { LocalFileStorage } from '../src/storage/file-storage';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const ACTOR = { userId: 'u-admin-1', role: 'ADMIN', username: 'admin' };
const RD = { id: 'rd1', reportId: 'r1', aliasRaw: '(REG 1) LAMP_OMM', locationRaw: 'Lampung' };

// Isolated temp storage root so evidence uploads never write into cwd/generated.
let storageRoot: string;
beforeAll(() => { storageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rmars-data-entry-')); });
afterAll(() => { fs.rmSync(storageRoot, { recursive: true, force: true }); });

type Store = Record<string, any[]>;

function makeStore(): Store {
  return {
    reportDevice: [{ ...RD }],
    preventiveScheduleEntry: [], callDurationEntry: [], deviceManagementEntry: [],
    preventiveInspectionEntry: [], correctiveMaintenanceEntry: [], reportScheduleLink: [],
    reportEvidence: [], auditLog: [],
    report: [{ id: 'r1', region: 'REGION I', area: 'LAMPUNG', periodStart: new Date('2026-08-21'), periodEnd: new Date('2026-09-20'), contractNumber: 'c', templateVersion: 't', reportVersion: 1, status: 'DRAFT', generatedAt: null }],
    reportDevices: [{
      id: 'rd1', deviceId: 'd1', aliasRaw: '(REG 1) LAMP_OMM', aliasNormalized: '(REG 1) LAMP_OMM',
      serialNumberRaw: 'SN1', subscribeNumberRaw: '0000163', gsmNumberRaw: null, imei1Raw: null, imei2Raw: null,
      locationRaw: 'Lampung', radioTypeRaw: 'PNC460 UL', groupingChannelRaw: null, snapshotAt: new Date(),
    }],
  };
}

function model(store: Store, key: string, unique?: string[]) {
  const rows = () => store[key];
  return {
    findMany: async (args?: any) => {
      let out = rows().map((r) => ({ ...r }));
      if (args?.where) {
        for (const [k, v] of Object.entries(args.where)) out = out.filter((r) => (r as any)[k] === v);
      }
      return out;
    },
    findFirst: async ({ where }: any = {}) => {
      const found = rows().find((r) => Object.entries(where).every(([k, v]) => (r as any)[k] === v));
      return found ? { ...found } : null;
    },
    findUnique: async ({ where }: any) => {
      if (key === 'report' || key === 'reportDevice') return rows().find((r) => r.id === where.id) ? { ...rows().find((r) => r.id === where.id) } : null;
      if (unique) {
        return rows().find((r) => unique.every((u) => (r as any)[u] === (where as any)[u] || (where as any)[`${key}_${u}`] === undefined)) ?? null;
      }
      const found = rows().find((r) => Object.entries(where).every(([k, v]) => (r as any)[k] === v));
      return found ? { ...found } : null;
    },
    upsert: async ({ where, create, update }: any) => {
      const keys = Object.keys(where)[0];
      const crit = where[keys];
      let rec = rows().find((r) => Object.entries(crit).every(([k, v]) => (r as any)[k] === v));
      if (!rec) { rec = { id: `${key}${rows().length + 1}`, ...create }; rows().push(rec); }
      else Object.assign(rec, update);
      return { ...rec };
    },
    create: async ({ data }: any) => { const rec = { id: `${key}${rows().length + 1}`, ...data }; rows().push(rec); return { ...rec }; },
    update: async ({ where, data }: any) => {
      const rec = rows().find((r) => r.id === where.id);
      Object.assign(rec, data);
      return { ...rec };
    },
    delete: async ({ where }: any) => {
      const i = rows().findIndex((r) => r.id === where.id);
      const [gone] = rows().splice(i, 1);
      return gone;
    },
  };
}

function fakePrisma(store: Store) {
  return {
    reportDevice: model(store, 'reportDevice'),
    preventiveScheduleEntry: model(store, 'preventiveScheduleEntry'),
    callDurationEntry: model(store, 'callDurationEntry'),
    deviceManagementEntry: model(store, 'deviceManagementEntry'),
    preventiveInspectionEntry: model(store, 'preventiveInspectionEntry'),
    correctiveMaintenanceEntry: model(store, 'correctiveMaintenanceEntry'),
    reportScheduleLink: model(store, 'reportScheduleLink'),
    reportEvidence: model(store, 'reportEvidence'),
    auditLog: { create: async ({ data }: any) => { const rec = { id: `a${store.auditLog.length + 1}`, ...data }; store.auditLog.push(rec); return rec; } },
    report: {
      findUnique: async ({ where }: any) => {
        if (where.id !== 'r1') return null;
        return {
          id: 'r1', region: 'REGION I', area: 'LAMPUNG',
          periodStart: new Date('2026-08-21'), periodEnd: new Date('2026-09-20'),
          contractNumber: 'c', templateVersion: 't', reportVersion: 1, status: 'DRAFT', generatedAt: null,
          reportDevices: store.reportDevices, permitAttachments: [], reportFiles: [],
        };
      },
    },
  } as any;
}

function svc(store: Store) {
  const prisma = fakePrisma(store);
  const audit = { record: async (input: any) => { const rec = { id: `a${store.auditLog.length + 1}`, ...input, createdAt: new Date() }; store.auditLog.push(rec); return rec; } };
  return new ReportDataService(prisma, audit as any, new LocalFileStorage(storageRoot));
}

describe('PLAN T — Report data entry (Section 2 manual input)', () => {
  test('2.1: date saved, empty valid, DD/MM/YYYY display, multiline preserved, no auto date', async () => {
    const store = makeStore();
    const s = svc(store);
    const saved = await s.upsertSchedule('r1', 'rd1', { plannedCurrent: '2026-09-09', realizedCurrent: null, description: 'Line one\nLine two', plannedNext: '2026-10-09' }, ACTOR);
    expect(saved.plannedCurrent).toBe('2026-09-09');
    expect(saved.realizedCurrent).toBeNull();
    expect(saved.description).toBe('Line one\nLine two');
    expect(saved.plannedCurrentDisplay).toBe('09/09/2026');
    expect(saved.plannedNextDisplay).toBe('09/10/2026');
    await expect(s.upsertSchedule('r1', 'rd1', { plannedCurrent: 'not-a-date' }, ACTOR)).rejects.toThrow();
  });

  test('2.1: empty schedule stays empty (no Sesuai Jadwal default)', async () => {
    const store = makeStore();
    const data = await svc(store).sectionData('r1');
    expect(data.schedules).toHaveLength(0);
  });

  test('2.2: minutes saved, total = deterministic sum (T.7 canonical)', async () => {
    const store = makeStore();
    store.reportDevice.length = 0;
    store.reportDevices.length = 0;
    const s = svc(store);
    const minutes = [30, 15, 45, 0, 60, 10, 5, 20, 25, 35, 40, 50, 55];
    for (let i = 0; i < 13; i++) {
      store.reportDevice.push({ id: `rd${i + 1}`, reportId: 'r1', aliasRaw: `A${i}`, locationRaw: 'Lampung' });
      store.reportDevices.push({
        id: `rd${i + 1}`, deviceId: `d${i}`, aliasRaw: `A${i}`, aliasNormalized: `A${i}`, serialNumberRaw: `SN${i}`,
        subscribeNumberRaw: `0000${163 + i}`, gsmNumberRaw: null, imei1Raw: null, imei2Raw: null,
        locationRaw: 'Lampung', radioTypeRaw: 'PNC460 UL', groupingChannelRaw: null, snapshotAt: new Date(),
      });
      await s.upsertCallDuration('r1', `rd${i + 1}`, { durationMinutes: minutes[i] }, ACTOR);
    }
    const assembly = new ReportAssemblyService(fakePrisma(store) as any);
    const data = await assembly.assemble('r1');
    const expected = minutes.reduce((a, b) => a + b, 0);
    const expectedSecs = expected * 60;
    const expectedHMS = `${String(Math.floor(expectedSecs / 3600)).padStart(2, '0')}:${String(Math.floor((expectedSecs % 3600) / 60)).padStart(2, '0')}:${String(expectedSecs % 60).padStart(2, '0')}`;
    expect(data.sections['2.2_call_activities'].totals.totalRaw).toBe(expectedHMS);
    expect(data.sections['2.2_call_activities'].totals.totalSeconds).toBe(expectedSecs);
    expect(data.sections['2.2_call_activities'].rows[0].displayValue).toBe('00:30:00');
  });

  test('2.2: blank duration allowed, counts as zero in total but stays blank', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.upsertCallDuration('r1', 'rd1', { duration: null }, ACTOR);
    const assembly = new ReportAssemblyService(fakePrisma(store) as any);
    const data = await assembly.assemble('r1');
    const row = data.sections['2.2_call_activities'].rows.find((r) => r.reportDeviceId === 'rd1');
    expect(row?.durationMinutes).toBeNull();
    expect(row?.durationSeconds).toBeNull();
    expect(row?.displayValue).toBeNull();
    expect(data.sections['2.2_call_activities'].totals.totalRaw).toBeNull();
    await expect(s.upsertCallDuration('r1', 'rd1', { duration: 'abc' } as any, ACTOR)).rejects.toThrow();
    await expect(s.upsertCallDuration('r1', 'rd1', { durationSeconds: -10 } as any, ACTOR)).rejects.toThrow();
    await expect(s.upsertCallDuration('r1', 'rd1', { durationSeconds: 'abc' } as any, ACTOR)).rejects.toThrow();
    await expect(s.upsertCallDuration('r1', 'rd1', { duration: '25:99:99' }, ACTOR)).rejects.toThrow();
  });

  test('2.2: legacy HH:MM:SS rows still contribute seconds exactly', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.upsertCallDuration('r1', 'rd1', { duration: '01:30:00' }, ACTOR);
    const assembly = new ReportAssemblyService(fakePrisma(store) as any);
    const data = await assembly.assemble('r1');
    expect(data.sections['2.2_call_activities'].totals.totalSeconds).toBe(5400);
    expect(data.sections['2.2_call_activities'].totals.totalRaw).toBe('01:30:00');
    expect(data.sections['2.2_call_activities'].rows[0].displayValue).toBe('01:30:00');
  });

  test('2.3: numeric measures + controlled comparators/quota enforced', async () => {
    const store = makeStore();
    const s = svc(store);
    const saved = await s.upsertDeviceManagement('r1', 'rd1', {
      lastCheckedRaw: '2026-09-10', batteryLevelRaw: '97', wifiCurrentRaw: '308', wifiPrevRaw: '37.85',
      wifiComparisonRaw: '>', gsmCurrentRaw: '0.24', gsmPrevRaw: '150', gsmComparisonRaw: '<', gsm80PctRaw: 'O',
    }, ACTOR);
    expect(saved.wifiComparisonRaw).toBe('>');
    expect(saved.gsmComparisonRaw).toBe('<');
    expect(saved.gsm80PctRaw).toBe('O');
    expect(saved.wifiPrevRaw).toBe('37.85');
    // lastCheckedRaw is legacy-only: it is accepted but never persisted by this path.
    expect(store.deviceManagementEntry.find((r) => r.reportDeviceId === 'rd1')?.lastCheckedRaw).toBeUndefined();
    const assembly = new ReportAssemblyService(fakePrisma(store) as any);
    const data = await assembly.assemble('r1');
    const row = data.sections['2.3_device_managements'].rows.find((r) => r.reportDeviceId === 'rd1');
    expect(row?.wifiComparisonRaw).toBe('>');
    expect(row?.gsmComparisonRaw).toBe('<');
    await expect(s.upsertDeviceManagement('r1', 'rd1', { gsmComparisonRaw: '=' }, ACTOR)).rejects.toThrow();
    await expect(s.upsertDeviceManagement('r1', 'rd1', { wifiComparisonRaw: '<=' }, ACTOR)).rejects.toThrow();
    await expect(s.upsertDeviceManagement('r1', 'rd1', { gsmComparisonRaw: 'abc' }, ACTOR)).rejects.toThrow();
    await expect(s.upsertDeviceManagement('r1', 'rd1', { wifiCurrentRaw: '100 MB' }, ACTOR)).rejects.toThrow();
    await expect(s.upsertDeviceManagement('r1', 'rd1', { gsmCurrentRaw: '>150' }, ACTOR)).rejects.toThrow();
    await expect(s.upsertDeviceManagement('r1', 'rd1', { batteryLevelRaw: '120' }, ACTOR)).rejects.toThrow();
    await expect(s.upsertDeviceManagement('r1', 'rd1', { gsm80PctRaw: 'cek' }, ACTOR)).rejects.toThrow();
  });

  test('2.3: legacy lastCheckedRaw is preserved, never cleared or re-written', async () => {
    const store = makeStore();
    // Seed a row as an older client would have left it: a stored Last Checked date.
    store.deviceManagementEntry.push({
      id: 'm-legacy', reportId: 'r1', reportDeviceId: 'rd1',
      lastCheckedRaw: '2026-08-31', batteryLevelRaw: '40',
      wifiCurrentRaw: null, wifiPrevRaw: null, wifiComparisonRaw: null,
      gsmCurrentRaw: null, gsmPrevRaw: null, gsmComparisonRaw: null, gsm80PctRaw: null,
    });
    const s = svc(store);

    // Save without lastCheckedRaw, exactly as the current Section 2.3 form does.
    const saved = await s.upsertDeviceManagement('r1', 'rd1', {
      batteryLevelRaw: '85', wifiCurrentRaw: '308', wifiPrevRaw: '37.85',
      wifiComparisonRaw: '>', gsmCurrentRaw: '0.24', gsmPrevRaw: '150',
      gsmComparisonRaw: '<', gsm80PctRaw: 'O',
    }, ACTOR);

    expect(saved.lastCheckedRaw).toBe('2026-08-31');
    expect(saved.batteryLevelRaw).toBe('85');
    const stored = store.deviceManagementEntry.find((r) => r.reportDeviceId === 'rd1');
    expect(stored?.lastCheckedRaw).toBe('2026-08-31');

    // A legacy payload still carrying the date must also leave it untouched.
    const legacySave = await s.upsertDeviceManagement('r1', 'rd1', {
      lastCheckedRaw: '2026-09-10', batteryLevelRaw: '65', wifiCurrentRaw: '308', wifiPrevRaw: '37.85',
      wifiComparisonRaw: '>', gsmCurrentRaw: '0.24', gsmPrevRaw: '150',
      gsmComparisonRaw: '<', gsm80PctRaw: 'O',
    }, ACTOR);
    expect(legacySave.lastCheckedRaw).toBe('2026-08-31');
    expect(legacySave.batteryLevelRaw).toBe('65');

    // The date must not surface in report output for Section 2.3.
    const assembly = new ReportAssemblyService(fakePrisma(store) as any);
    const data = await assembly.assemble('r1');
    const row = data.sections['2.3_device_managements'].rows.find((r) => r.reportDeviceId === 'rd1');
    expect(row?.batteryLevelRaw).toBe('65');
    expect(Object.keys(row ?? {})).not.toContain('lastCheckedRaw');

    // Other management fields still save correctly.
    expect(stored?.wifiComparisonRaw).toBe('>');
    expect(stored?.gsmComparisonRaw).toBe('<');
    expect(stored?.gsm80PctRaw).toBe('O');
    expect(stored?.wifiPrevRaw).toBe('37.85');
  });

  test('2.4: O/N select, switch, mutual exclusion, blank default', async () => {
    const store = makeStore();
    const s = svc(store);
    const assembly = new ReportAssemblyService(fakePrisma(store) as any);
    let data = await assembly.assemble('r1');
    expect(data.sections['2.4_preventive_inspections'].rows.find((r) => r.reportDeviceId === 'rd1')?.softwareOs).toBeNull();
    await s.upsertInspection('r1', 'rd1', { parameterCode: 'OS', status: 'O' }, ACTOR);
    data = await assembly.assemble('r1');
    expect(data.sections['2.4_preventive_inspections'].rows.find((r) => r.reportDeviceId === 'rd1')?.softwareOs).toBe('O');
    await s.upsertInspection('r1', 'rd1', { parameterCode: 'OS', status: 'N' }, ACTOR);
    data = await assembly.assemble('r1');
    expect(data.sections['2.4_preventive_inspections'].rows.find((r) => r.reportDeviceId === 'rd1')?.softwareOs).toBe('N');
    await expect(s.upsertInspection('r1', 'rd1', { parameterCode: 'OS', status: 'X' }, ACTOR)).rejects.toThrow();
    await expect(s.upsertInspection('r1', 'rd1', { parameterCode: 'BOGUS', status: 'O' }, ACTOR)).rejects.toThrow();
  });

  test('2.5: empty stays empty, filled row persists, no auto-generation from N', async () => {
    const store = makeStore();
    const s = svc(store);
    await s.upsertInspection('r1', 'rd1', { parameterCode: 'OS', status: 'N' }, ACTOR);
    let data = await new ReportAssemblyService(fakePrisma(store) as any).assemble('r1');
    expect(data.sections['2.5_corrective_maintenances'].rows).toHaveLength(0);
    const created = await s.createCorrective('r1', { reportDeviceId: 'rd1', entryDate: '2026-09-10', anomaly: 'Line A\nLine B', solution: 'Restart', status: 'OPEN' }, ACTOR);
    expect(created.aliasText).toBe('(REG 1) LAMP_OMM');
    expect(created.entryDateDisplay).toBe('10/09/2026');
    data = await new ReportAssemblyService(fakePrisma(store) as any).assemble('r1');
    expect(data.sections['2.5_corrective_maintenances'].rows).toHaveLength(1);
    await s.deleteCorrective('r1', created.id, ACTOR);
    data = await new ReportAssemblyService(fakePrisma(store) as any).assemble('r1');
    expect(data.sections['2.5_corrective_maintenances'].rows).toHaveLength(0);
  });

  test('2.6: https ok, javascript:/data:/file: rejected, empty allowed', async () => {
    const store = makeStore();
    const s = svc(store);
    const ok = await s.upsertScheduleLink('r1', { url: 'https://example.com/schedule.xlsx', displayName: 'Jadwal' }, ACTOR);
    expect(ok.url).toContain('https://');
    await expect(s.upsertScheduleLink('r1', { url: 'javascript:alert(1)' }, ACTOR)).rejects.toThrow();
    await expect(s.upsertScheduleLink('r1', { url: 'data:text/html,hi' }, ACTOR)).rejects.toThrow();
    await expect(s.upsertScheduleLink('r1', { url: 'file:///etc/passwd' }, ACTOR)).rejects.toThrow();
    const cleared = await s.upsertScheduleLink('r1', { url: null }, ACTOR);
    expect(cleared.url).toBeNull();
  });

  test('2.7: evidence upload validates type/size/scope; missing = empty cell', async () => {
    const store = makeStore();
    const s = svc(store);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 10, 0, 0, 0, 20, 8, 2, 0, 0, 0]);
    const file = { originalname: 'batt.png', mimetype: 'image/png', size: png.length, buffer: png } as unknown as Express.Multer.File;
    const rec = await s.uploadEvidence('r1', 'rd1', 'BATTERY', 0, file, ACTOR);
    expect(rec.evidenceType).toBe('BATTERY');
    expect(rec.id).toBeTruthy();
    const stored = store.reportEvidence.find((e: any) => e.id === rec.id);
    expect(stored?.width).toBe(10);
    await expect(s.uploadEvidence('r1', 'rd1', 'WLAN', 0, { originalname: 'x.gif', mimetype: 'image/gif', size: 10, buffer: Buffer.from('GIF89a....') } as any, ACTOR)).rejects.toThrow();
    await expect(s.uploadEvidence('r1', 'rd1', 'GSM', 0, { originalname: 'evil.exe', mimetype: 'image/png', size: 10, buffer: Buffer.from('MZ..........') } as any, ACTOR)).rejects.toThrow();
    await expect(s.uploadEvidence('r1', 'other-rd', 'GSM', 0, file, ACTOR)).rejects.toThrow();
    const assembly = new ReportAssemblyService(fakePrisma(store) as any);
    const data = await assembly.assemble('r1');
    expect(data.sections['2.7_evidences'].rows.find((r) => r.reportDeviceId === 'rd1')?.batteryRef).toBe(rec.id);
    await s.deleteEvidence('r1', rec.id, ACTOR);
    const data2 = await assembly.assemble('r1');
    expect(data2.sections['2.7_evidences'].rows.find((r) => r.reportDeviceId === 'rd1')?.batteryRef).toBeNull();
  });

  test('scope: cross-report device rejected; audit recorded', async () => {
    const store = makeStore();
    const s = svc(store);
    await expect(s.upsertSchedule('other-report', 'rd1', { plannedCurrent: '2026-09-09' }, ACTOR)).rejects.toThrow();
    await s.upsertSchedule('r1', 'rd1', { plannedCurrent: '2026-09-09' }, ACTOR);
    expect(store.auditLog.filter((a) => a.action === 'REPORT_SECTION_UPDATED').length).toBeGreaterThan(0);
    expect(store.auditLog[0].actorUserId).toBe('u-admin-1');
  });

  test('snapshot isolation: manual entry never touches Device master or ReportDevice', async () => {
    const store = makeStore();
    (store as any).device = [{ id: 'd1', aliasRaw: '(REG 1) LAMP_OMM' }];
    const before = JSON.stringify(store.reportDevices);
    const s = svc(store);
    await s.upsertSchedule('r1', 'rd1', { plannedCurrent: '2026-09-09', description: 'x' }, ACTOR);
    await s.upsertCallDuration('r1', 'rd1', { durationMinutes: 60 }, ACTOR);
    expect(JSON.stringify(store.reportDevices)).toBe(before);
    expect((store as any).device[0].aliasRaw).toBe('(REG 1) LAMP_OMM');
  });
});

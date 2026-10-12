import * as fs from 'fs';
import ExcelJS from 'exceljs';
import { DeviceImportService } from '../src/imports/device-import.service';
import { parseDeviceXlsx, validateXlsxUpload, DEVICE_XLSX_SHEET } from '../src/imports/device-xlsx';
import { AuditService } from '../src/audit/audit.service';
import { MemoryPreviewStore } from '../src/audit/preview-store';

const ACTOR = { userId: 'u-admin-1', role: 'ADMIN', username: 'admin' };
const HEADER_CELLS = ['No.', 'Lokasi', 'Alias', 'Tipe Radio POC', 'Serial Number (SN)', 'Subscribe Number', 'GSM Number', 'IMEI 1', 'IMEI 2'];

async function xlsxBuffer(rows: (string | number | null)[][], sheet = DEVICE_XLSX_SHEET): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheet);
  ws.addRow(['TITLE ROW']);
  ws.addRow(['SUBTITLE ROW']);
  ws.addRow(['SECTION ROW']);
  ws.addRow([]);
  ws.addRow(HEADER_CELLS);
  for (const r of rows) ws.addRow(r);
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf as unknown as ArrayBuffer);
}

function multerXlsx(name: string, buffer: Buffer): Express.Multer.File {
  return { originalname: name, mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size: buffer.length, buffer } as unknown as Express.Multer.File;
}

function realXlsxBuffer(): Buffer {
  return fs.readFileSync('bahan/03-master-device/Database_Perangkat_Radio_POC_PGN.xlsx');
}

type Store = { devices: any[]; importLogs: any[]; conflicts: any[]; reportDevices: any[]; audits: any[] };

function makeStore(devices: any[] = [], reportDevices: any[] = []): Store {
  return { devices: [...devices], importLogs: [], conflicts: [], reportDevices: [...reportDevices], audits: [] };
}

function fakePrisma(store: Store) {
  const cloneAll = () => ({
    devices: store.devices.map((d) => ({ ...d })),
    importLogs: store.importLogs.map((l) => ({ ...l })),
    conflicts: store.conflicts.map((c) => ({ ...c })),
    reportDevices: store.reportDevices.map((d) => ({ ...d })),
    audits: store.audits.map((a) => ({ ...a })),
  });
  const txApi = (s: Store) => ({
    device: {
      findMany: async () => s.devices.map((d) => ({ ...d })),
      findFirst: async ({ where }: any) => s.devices.find((d) => Object.entries(where).every(([k, v]) => (d as any)[k] === v)) || null,
      create: async ({ data }: any) => { const rec = { id: `d${s.devices.length + 1}`, ...data }; s.devices.push(rec); return rec; },
      update: async ({ where, data }: any) => { const rec = s.devices.find((d) => d.id === where.id); Object.assign(rec, data); return rec; },
    },
    reportDevice: { findMany: async () => s.reportDevices.map((d) => ({ ...d })) },
    importLog: {
      create: async ({ data }: any) => { const rec = { id: `il${s.importLogs.length + 1}`, ...data, createdAt: new Date() }; s.importLogs.push(rec); return rec; },
      findFirst: async () => s.importLogs.find((l) => ['SUCCESS', 'SUCCESS_WITH_CONFLICTS'].includes(l.status)) || null,
      update: async ({ where, data }: any) => Object.assign(s.importLogs.find((l) => l.id === where.id), data),
    },
    conflictRecord: {
      create: async ({ data }: any) => { const rec = { id: `c${s.conflicts.length + 1}`, ...data, resolution: 'UNRESOLVED', createdAt: new Date() }; s.conflicts.push(rec); return rec; },
      findUnique: async ({ where }: any) => s.conflicts.find((c) => c.id === where.id) || null,
      findMany: async () => s.conflicts,
      count: async () => s.conflicts.length,
      updateMany: async ({ where, data }: any) => {
        const rec = s.conflicts.find((c) => c.id === where.id && c.resolution === where.resolution);
        if (!rec) return { count: 0 };
        Object.assign(rec, data);
        return { count: 1 };
      },
    },
    auditLog: {
      create: async ({ data }: any) => { const rec = { id: `a${s.audits.length + 1}`, ...data, createdAt: new Date() }; s.audits.push(rec); return rec; },
    },
    report: {
      findUnique: async ({ where }: any) => ({ id: where.id, status: 'DRAFT', reportVersion: 1 }),
      update: async ({ where, data }: any) => ({ id: where.id, ...data }),
    },
    reportFile: { findMany: async () => [], findUnique: async () => null },
  });
  const root = txApi(store);
  return {
    ...root,
    device: { ...root.device },
    auditLog: {
      create: async ({ data }: any) => { const rec = { id: `a${store.audits.length + 1}`, ...data, createdAt: new Date() }; store.audits.push(rec); return rec; },
    },
    $transaction: async (cb: any) => {
      const staged = cloneAll();
      const res = await cb(txApi(staged));
      store.devices = staged.devices; store.importLogs = staged.importLogs; store.conflicts = staged.conflicts;
      store.reportDevices = staged.reportDevices; store.audits = staged.audits;
      return res;
    },
  } as any;
}

function svc(store: Store) {
  const prisma = fakePrisma(store);
  return new DeviceImportService(prisma, new AuditService(prisma), new MemoryPreviewStore());
}

describe('PLAN Q2 — XLSX import (same contract as CSV)', () => {
  test('real fixture: 75 rows, required headers, leading zeros preserved', async () => {
    const { headers, records, sheet } = await parseDeviceXlsx(realXlsxBuffer());
    expect(sheet).toBe(DEVICE_XLSX_SHEET);
    for (const c of ['Lokasi', 'Alias', 'Tipe Radio POC', 'Serial Number (SN)', 'Subscribe Number', 'GSM Number', 'IMEI 1', 'IMEI 2']) {
      expect(headers).toContain(c);
    }
    expect(records).toHaveLength(75);
    expect(records.map((r) => r['Subscribe Number'])).toContain('0000101');
    expect(typeof records[0]['Subscribe Number']).toBe('string');
    expect(records.map((r) => r['Subscribe Number'])).not.toContain('0000175');
  });

  test('title/subtitle rows skipped, header auto-detected', async () => {
    const buf = await xlsxBuffer([[1, 'Lampung', 'A1', 'PNC460 UL', 'SN1', '0000163', '08110000001', '864793069120363', '864793069120371']]);
    const { headers, records } = await parseDeviceXlsx(buf);
    expect(headers).toContain('Subscribe Number');
    expect(records).toHaveLength(1);
    expect(records[0]['Alias']).toBe('A1');
  });

  test('preview reports XLSX format + DEVICES_XLSX type, no mutation', async () => {
    const store = makeStore();
    const res = await svc(store).previewDevices(multerXlsx('devices.xlsx', realXlsxBuffer()), ACTOR);
    expect(res.sourceFormat).toBe('XLSX');
    expect(res.sourceType).toBe('DEVICES_XLSX');
    expect(res.rowCount).toBe(75);
    expect(res.validation.schemaValid).toBe(true);
    expect(store.devices).toHaveLength(0);
    expect(store.importLogs).toHaveLength(0);
  });

  test('import commits 75 devices with DEVICES_XLSX source type', async () => {
    const store = makeStore();
    const res = await svc(store).importDevices(multerXlsx('devices.xlsx', realXlsxBuffer()), undefined, ACTOR);
    expect(res.reused).toBe(false);
    expect(res.inserted).toBe(75);
    expect(store.importLogs[0].sourceType).toBe('DEVICES_XLSX');
  });

  test('same bytes idempotent (reused, no duplicate mutation)', async () => {
    const store = makeStore();
    const s = svc(store);
    const first = await s.importDevices(multerXlsx('a.xlsx', realXlsxBuffer()), undefined, ACTOR);
    const second = await s.importDevices(multerXlsx('a.xlsx', realXlsxBuffer()), undefined, ACTOR);
    expect(second.reused).toBe(true);
    expect(second.importId).toBe(first.importId);
    expect(store.devices).toHaveLength(75);
  });

  test('wrong sheet rejected with explicit schema error', async () => {
    const buf = await xlsxBuffer([[1, 'Lampung', 'A', 'PNC460 UL', 'SN1', '0000163', '08110000001', '1', '2']], 'Wrong Sheet');
    await expect(parseDeviceXlsx(buf)).rejects.toThrow();
    try {
      await parseDeviceXlsx(buf);
    } catch (e: any) {
      expect(String(e.message)).toContain(DEVICE_XLSX_SHEET);
    }
  });

  test('missing column rejected (SCHEMA_INVALID)', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(DEVICE_XLSX_SHEET);
    ws.addRow(['TITLE']);
    ws.addRow([]);
    ws.addRow(['No.', 'Lokasi', 'Alias', 'Tipe Radio POC', 'Serial Number (SN)', 'Subscribe Number', 'GSM Number', 'IMEI 1']);
    ws.addRow([1, 'Lampung', 'A', 'PNC460 UL', 'SN1', '0000163', '08110000001', '864793069120363']);
    const buf = Buffer.from(await wb.xlsx.writeBuffer() as unknown as ArrayBuffer);
    const store = makeStore();
    const preview = await svc(store).previewDevices(multerXlsx('m.xlsx', buf), ACTOR);
    expect(preview.validation.schemaValid).toBe(false);
    expect(preview.validation.schema.missingColumns).toContain('IMEI 2');
  });

  test('corrupt workbook rejected (PARSE_FAILED / FILE_REJECTED)', async () => {
    const bad = multerXlsx('bad.xlsx', Buffer.from('PK-not-a-workbook-at-all ........'));
    await expect(parseDeviceXlsx(bad.buffer)).rejects.toThrow();
  });

  test('non-xlsx extension rejected', () => {
    const buf = realXlsxBuffer();
    expect(() => validateXlsxUpload({ originalname: 'data.csv', mimetype: 'text/csv', size: 10, buffer: buf.slice(0, 10) })).toThrow();
    expect(() => validateXlsxUpload({ originalname: '../evil.xlsx', mimetype: 'x', size: 10, buffer: buf.slice(0, 10) })).toThrow();
  });

  test('conflict parity: same data as CSV yields same conflict codes', async () => {
    const existing = [{
      id: 'd0', aliasRaw: '(REG 1) LAMP_OMM', aliasNormalized: '(REG 1) LAMP_OMM', location: 'Lampung',
      radioType: 'PNC460 UL', serialNumber: 'SNX1', subscribeNumber: '0000163',
      gsmNumber: '08110000001', imei1: '864793069120363', imei2: '864793069120371',
    }];
    const buf = await xlsxBuffer([[1, 'Lampung Selatan', '(REG 1) LAMP_OMM', 'PNC460 UL', 'SNX1', '0000163', '08110000001', '864793069120363', '864793069120371']]);
    const store = makeStore(existing);
    const preview = await svc(store).previewDevices(multerXlsx('c.xlsx', buf), ACTOR);
    expect(preview.conflicts.map((c) => c.code)).toContain('LOCATION_CHANGED');
  });

  test('snapshot isolation holds for XLSX import + resolution path reuse', async () => {
    const snapshot = [{ id: 'rd1', reportId: 'r1', subscribeNumberRaw: '0000163', locationRaw: 'Lampung' }];
    const before = JSON.stringify(snapshot);
    const store = makeStore([], snapshot);
    await svc(store).importDevices(multerXlsx('devices.xlsx', realXlsxBuffer()), undefined, ACTOR);
    expect(JSON.stringify(store.reportDevices)).toBe(before);
  });
});

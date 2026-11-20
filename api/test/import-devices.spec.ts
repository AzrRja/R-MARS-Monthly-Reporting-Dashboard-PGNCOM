import * as fs from 'fs';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../src/auth/roles.guard';
import { ROLES_KEY } from '../src/auth/roles.decorator';
import { IS_PUBLIC_KEY } from '../src/auth/public.decorator';
import { DeviceImportService } from '../src/imports/device-import.service';
import {
  DEVICE_REQUIRED_COLUMNS,
  buildDeviceCsvPreview,
  parseDeviceCsv,
  sha256Bytes,
  validateCsvUpload,
} from '../src/imports/device-csv';

const HEADER = 'Lokasi,Alias,Tipe Radio POC,Serial Number (SN),Subscribe Number,GSM Number,IMEI 1,IMEI 2';

function multerFile(name: string, text: string, mimetype = 'text/csv'): Express.Multer.File {
  const buffer = Buffer.from(text, 'utf8');
  return { originalname: name, mimetype, size: buffer.length, buffer } as unknown as Express.Multer.File;
}

function row(
  lokasi: string,
  alias: string,
  radio: string,
  sn: string,
  sub: string,
  gsm: string,
  imei1: string,
  imei2: string,
): string {
  return [lokasi, alias, radio, sn, sub, gsm, imei1, imei2].join(',');
}

function realCsvBuffer(): Buffer {
  return fs.readFileSync('bahan/03-master-device/Rekapitulasi_Perangkat_Radio_POC.csv');
}

function realCsvFile(): Express.Multer.File {
  const buffer = realCsvBuffer();
  return { originalname: 'Rekapitulasi_Perangkat_Radio_POC.csv', mimetype: 'text/csv', size: buffer.length, buffer } as unknown as Express.Multer.File;
}

type Store = {
  devices: any[];
  importLogs: any[];
  conflicts: any[];
  reportDevices: any[];
};

function makeStore(devices: any[] = [], reportDevices: any[] = []): Store {
  return { devices: [...devices], importLogs: [], conflicts: [], reportDevices: [...reportDevices] };
}

function fakePrisma(store: Store, opts: { failOnAliasContains?: string } = {}) {
  const cloneRows = () => ({
    devices: store.devices.map((d) => ({ ...d })),
    importLogs: store.importLogs.map((l) => ({ ...l })),
    conflicts: store.conflicts.map((c) => ({ ...c })),
  });
  const txApi = (s: { devices: any[]; importLogs: any[]; conflicts: any[] }) => ({
    device: {
      findMany: async () => s.devices.map((d) => ({ ...d })),
      create: async ({ data }: any) => {
        if (opts.failOnAliasContains && String(data.aliasRaw).includes(opts.failOnAliasContains)) {
          throw new Error('simulated device insert failure');
        }
        const rec = { id: `d${s.devices.length + 1}`, ...data };
        s.devices.push(rec);
        return rec;
      },
    },
    importLog: {
      create: async ({ data }: any) => {
        const rec = { id: `il${s.importLogs.length + 1}`, ...data, createdAt: new Date() };
        s.importLogs.push(rec);
        return rec;
      },
      update: async ({ where, data }: any) => {
        const rec = s.importLogs.find((l) => l.id === where.id);
        Object.assign(rec, data);
        return rec;
      },
    },
    conflictRecord: {
      create: async ({ data }: any) => {
        const rec = { id: `c${s.conflicts.length + 1}`, ...data, resolution: 'UNRESOLVED', createdAt: new Date() };
        s.conflicts.push(rec);
        return rec;
      },
    },
  });
  return {
    device: {
      findMany: async () => store.devices.map((d) => ({ ...d })),
    },
    reportDevice: {
      findMany: async () => store.reportDevices.map((d) => ({ ...d })),
    },
    importLog: {
      findFirst: async ({ where }: any) =>
        store.importLogs.find((l) => (!where.fileHash || l.fileHash === where.fileHash) && (!where.status?.in || where.status.in.includes(l.status))) || null,
      findMany: async () => store.importLogs,
      findUnique: async ({ where }: any) => store.importLogs.find((l) => l.id === where.id) || null,
    },
    conflictRecord: {
      count: async ({ where }: any) => store.conflicts.filter((c) => !where?.importLogId || c.importLogId === where.importLogId).length,
      findMany: async ({ where }: any) => store.conflicts.filter((c) => !where?.importLogId || c.importLogId === where.importLogId),
    },
    $transaction: async (cb: any) => {
      const staged = cloneRows();
      const tx = txApi(staged);
      try {
        const res = await cb(tx);
        store.devices = staged.devices;
        store.importLogs = staged.importLogs;
        store.conflicts = staged.conflicts;
        return res;
      } catch (e) {
        throw e;
      }
    },
  } as any;
}

function guardAllows(roles: string[] | undefined, userRole: string | undefined): boolean {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);
  jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key: any) => {
    if (key === IS_PUBLIC_KEY) return undefined;
    if (key === ROLES_KEY) return roles;
    return undefined;
  });
  const ctx = { getHandler: () => ({}), getClass: () => ({}), switchToHttp: () => ({ getRequest: () => ({ user: userRole ? { role: userRole } : undefined }) }) } as any;
  try {
    return (guard.canActivate(ctx) as boolean) === true;
  } catch {
    return false;
  }
}

function errCode(e: any): string {
  try {
    const r = e?.getResponse?.();
    if (typeof r === 'object' && r?.code) return String(r.code);
    if (typeof r === 'string') return r;
  } catch {}
  return String(e?.message ?? e);
}

describe('PLAN O — Import devices CSV (22 cases)', () => {
  test('1. valid CSV preview returns analysis without mutating masters', async () => {
    const store = makeStore();
    const svc = new DeviceImportService(fakePrisma(store));
    const res = await svc.previewDevices(realCsvFile());
    expect(res.rowCount).toBe(75);
    expect(res.validation.schemaValid).toBe(true);
    expect(res.previewRows.length).toBeGreaterThan(0);
    expect(store.devices).toHaveLength(0);
    expect(store.importLogs).toHaveLength(0);
  });

  test('2. 75 rows parsed from real source', () => {
    const { records } = parseDeviceCsv(realCsvBuffer());
    expect(records).toHaveLength(75);
  });

  test('3. required columns validated against contract', () => {
    const { headers } = parseDeviceCsv(realCsvBuffer());
    for (const c of DEVICE_REQUIRED_COLUMNS) expect(headers).toContain(c);
  });

  test('4. BOM handled', async () => {
    const text = '﻿' + `${HEADER}\nLampung,(REG 1) LAMP_T1,PNC460 UL,SN0001,0000163,08110000001,864793069120363,864793069120371`;
    const preview = buildDeviceCsvPreview(Buffer.from(text, 'utf8'), 'bom.csv', []);
    expect(preview.columns[0]).toBe('Lokasi');
    expect(preview.rowCount).toBe(1);
  });

  test('5. quoted fields handled (comma inside quotes preserved)', () => {
    const text = `${HEADER}\nLampung,"(REG 1) LAMP, TEST",PNC460 UL,SN0001,0000163,08110000001,864793069120363,864793069120371`;
    const { records } = parseDeviceCsv(Buffer.from(text, 'utf8'));
    expect(records[0]['Alias']).toBe('(REG 1) LAMP, TEST');
  });

  test('6. CRLF and LF handled identically', () => {
    const body = 'Lampung,(REG 1) LAMP_T1,PNC460 UL,SN0001,0000163,08110000001,864793069120363,864793069120371';
    const crlf = parseDeviceCsv(Buffer.from(`${HEADER}\r\n${body}\r\n`, 'utf8'));
    const lf = parseDeviceCsv(Buffer.from(`${HEADER}\n${body}\n`, 'utf8'));
    expect(crlf.records).toHaveLength(1);
    expect(lf.records).toHaveLength(1);
    expect(crlf.records[0]).toEqual(lf.records[0]);
  });

  test('7. 0000163 preserved as STRING', () => {
    const { records } = parseDeviceCsv(realCsvBuffer());
    const subs = records.map((r) => r['Subscribe Number']);
    expect(subs).toContain('0000163');
    expect(typeof subs.find((s) => s === '0000163')).toBe('string');
  });

  test('8. 0000175 absent (never fabricated)', () => {
    const { records } = parseDeviceCsv(realCsvBuffer());
    expect(records.map((r) => r['Subscribe Number'])).not.toContain('0000175');
  });

  test('9. dash/empty raw values preserved; storage maps "-" and "" to NULL (documented)', async () => {
    const store = makeStore();
    const svc = new DeviceImportService(fakePrisma(store));
    const text = `${HEADER}\nLampung,(REG 1) LAMP_SEC,PNC360s,24508A0231,0000176,081181279344,,`;
    const preview = await svc.previewDevices(multerFile('dash.csv', text));
    expect(preview.validation.schemaValid).toBe(true);
    const first = preview.previewRows[0];
    expect(first.raw.imei1).toBe('');
    const res = await svc.importDevices(multerFile('dash.csv', text));
    const created = store.devices.find((d) => d.subscribeNumber === '0000176');
    expect(created.imei1).toBeNull();
    expect(created.imei2).toBeNull();
    expect(res.inserted).toBe(1);
  });

  test('10. malformed CSV rejected (ragged row)', async () => {
    const store = makeStore();
    const svc = new DeviceImportService(fakePrisma(store));
    const text = `${HEADER}\nLampung,ONLY_TWO_COLUMNS`;
    await expect(svc.previewDevices(multerFile('bad.csv', text))).rejects.toThrow();
    try {
      await svc.previewDevices(multerFile('bad.csv', text));
    } catch (e) {
      expect(errCode(e)).toContain('PARSE_FAILED');
    }
  });

  test('11. missing column rejected (SCHEMA_INVALID)', async () => {
    const store = makeStore();
    const svc = new DeviceImportService(fakePrisma(store));
    const headerMissing = 'Lokasi,Alias,Tipe Radio POC,Serial Number (SN),Subscribe Number,IMEI 1,IMEI 2';
    const text = `${headerMissing}\nLampung,(REG 1) LAMP_T1,PNC460 UL,SN0001,0000163,864793069120363,864793069120371`;
    const res = await svc.previewDevices(multerFile('missing.csv', text));
    expect(res.validation.schemaValid).toBe(false);
    expect(res.importId).toBeNull();
    await expect(svc.importDevices(multerFile('missing.csv', text))).rejects.toThrow();
    try {
      await svc.importDevices(multerFile('missing.csv', text));
    } catch (e) {
      expect(errCode(e)).toContain('SCHEMA_INVALID');
    }
  });

  test('12. duplicate header rejected (SCHEMA_INVALID)', async () => {
    const store = makeStore();
    const svc = new DeviceImportService(fakePrisma(store));
    const dupHeader = `${HEADER},Alias`;
    const text = `${dupHeader}\nLampung,(REG 1) LAMP_T1,PNC460 UL,SN0001,0000163,08110000001,864793069120363,864793069120371,EXTRA`;
    const res = await svc.previewDevices(multerFile('dup.csv', text));
    expect(res.validation.schemaValid).toBe(false);
    expect(res.validation.schema.duplicateColumns).toContain('Alias');
  });

  test('13. same file hash idempotent (second import reused)', async () => {
    const store = makeStore();
    const prisma = fakePrisma(store);
    const svc = new DeviceImportService(prisma);
    const first = await svc.importDevices(realCsvFile());
    expect(first.reused).toBe(false);
    expect(first.inserted).toBe(75);
    const second = await svc.importDevices(realCsvFile());
    expect(second.reused).toBe(true);
    expect(second.importId).toBe(first.importId);
    expect(store.devices).toHaveLength(75);
  });

  test('14. master conflict detected (same subscribe, changed location)', async () => {
    const existing = [{
      id: 'd0', aliasRaw: '(REG 1) LAMP_OMM', aliasNormalized: '(REG 1) LAMP_OMM', location: 'Lampung',
      radioType: 'PNC460 UL', serialNumber: 'SNX1', subscribeNumber: '0000163',
      gsmNumber: '08110000001', imei1: '864793069120363', imei2: '864793069120371',
    }];
    const store = makeStore(existing);
    const svc = new DeviceImportService(fakePrisma(store));
    const text = `${HEADER}\nLampung Selatan,(REG 1) LAMP_OMM,PNC460 UL,SNX1,0000163,08110000001,864793069120363,864793069120371`;
    const preview = await svc.previewDevices(multerFile('conflict.csv', text));
    const codes = preview.conflicts.map((c) => c.code);
    expect(codes).toContain('LOCATION_CHANGED');
  });

  test('15. conflict does not silently overwrite master', async () => {
    const existing = [{
      id: 'd0', aliasRaw: '(REG 1) LAMP_OMM', aliasNormalized: '(REG 1) LAMP_OMM', location: 'Lampung',
      radioType: 'PNC460 UL', serialNumber: 'SNX1', subscribeNumber: '0000163',
      gsmNumber: '08110000001', imei1: '864793069120363', imei2: '864793069120371',
    }];
    const store = makeStore(existing);
    const svc = new DeviceImportService(fakePrisma(store));
    const text = `${HEADER}\nLampung Selatan,(REG 1) LAMP_OMM,PNC460 UL,SNX1,0000163,08110000001,864793069120363,864793069120371`;
    const res = await svc.importDevices(multerFile('conflict.csv', text));
    expect(res.inserted).toBe(0);
    expect(store.devices.find((d) => d.subscribeNumber === '0000163').location).toBe('Lampung');
  });

  test('16. successful import creates ImportLog with counts', async () => {
    const store = makeStore();
    const svc = new DeviceImportService(fakePrisma(store));
    const res = await svc.importDevices(realCsvFile());
    expect(res.status).toMatch(/SUCCESS/);
    expect(store.importLogs).toHaveLength(1);
    const log = store.importLogs[0];
    expect(log.sourceType).toBe('DEVICES_CSV');
    expect(log.fileHash).toBe(res.sourceHash);
    expect(log.inserted).toBe(75);
  });

  test('17. failed transaction rolls back (no half-import)', async () => {
    const store = makeStore();
    const svc = new DeviceImportService(fakePrisma(store, { failOnAliasContains: 'TRIGGER_FAIL' }));
    const text = `${HEADER}\n${row('Lampung', '(REG 1) LAMP_OK', 'PNC460 UL', 'SN0001', '0000163', '08110000001', '864793069120363', '864793069120371')}\n${row('Lampung', '(REG 1) TRIGGER_FAIL', 'PNC460 UL', 'SN0002', '0000164', '08110000002', '864793069120389', '864793069120397')}`;
    await expect(svc.importDevices(multerFile('rollback.csv', text))).rejects.toThrow();
    expect(store.devices).toHaveLength(0);
    expect(store.importLogs).toHaveLength(0);
  });

  test('18. existing report snapshot unchanged after import', async () => {
    const snapshot = [{ id: 'rd1', reportId: 'r1', subscribeNumberRaw: '0000163', aliasRaw: '(REG 1) LAMP_OMM' }];
    const before = JSON.stringify(snapshot);
    const store = makeStore([], snapshot);
    const svc = new DeviceImportService(fakePrisma(store));
    await svc.importDevices(realCsvFile());
    expect(JSON.stringify(store.reportDevices)).toBe(before);
  });

  test('19. unauthorized import rejected (endpoints ADMIN-only behind JwtAuthGuard)', () => {
    const s = fs.readFileSync('src/imports/imports.controller.ts', 'utf-8');
    expect(s).toContain('JwtAuthGuard');
    expect(s).toContain('RolesGuard');
    const previewIdx = s.indexOf('previewDevices(');
    const importIdx = s.indexOf('importDevices(');
    expect(previewIdx).toBeGreaterThan(0);
    expect(importIdx).toBeGreaterThan(0);
    expect(s.slice(Math.max(0, previewIdx - 400), previewIdx)).toContain("@Roles('ADMIN')");
    expect(s.slice(Math.max(0, importIdx - 400), importIdx)).toContain("@Roles('ADMIN')");
    expect(guardAllows(['ADMIN'], undefined)).toBe(false);
  });

  test('20. VIEWER cannot import', () => {
    expect(guardAllows(['ADMIN'], 'VIEWER')).toBe(false);
  });

  test('21. PIC cannot import', () => {
    expect(guardAllows(['ADMIN'], 'PIC')).toBe(false);
  });

  test('22. ADMIN can import', () => {
    expect(guardAllows(['ADMIN'], 'ADMIN')).toBe(true);
  });

  test('file security: executable/oversized/traversal rejected, CSV validator rejects .xlsx', () => {
    expect(() => validateCsvUpload(multerFile('../../evil.csv', `${HEADER}\n`, 'text/csv'))).toThrow();
    const big = Buffer.alloc(10 * 1024 * 1024 + 1, 'a');
    expect(() => validateCsvUpload({ originalname: 'big.csv', mimetype: 'text/csv', size: big.length, buffer: big } as any)).toThrow();
    expect(() => validateCsvUpload(multerFile('data.xlsx', 'PK-fake', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'))).toThrow();
    expect(sha256Bytes(Buffer.from('a'))).toHaveLength(64);
  });

  test('schema: ImportLog supports nullable reportId (master imports)', async () => {
    const store = makeStore();
    const svc = new DeviceImportService(fakePrisma(store));
    await svc.importDevices(realCsvFile());
    expect(store.importLogs.length).toBeGreaterThan(0);
    const masterImport = store.importLogs.find((l) => l.reportId === null);
    expect(masterImport).toBeDefined();
    expect(['SUCCESS', 'SUCCESS_WITH_CONFLICTS']).toContain(masterImport!.status);
  });

  test('schema: ImportLog query handles null reportId gracefully', async () => {
    const store = makeStore();
    const prisma = fakePrisma(store);
    const svc = new DeviceImportService(prisma);
    await svc.importDevices(realCsvFile());
    const logs = await prisma.importLog.findMany();
    expect(logs.length).toBeGreaterThan(0);
    const withNullReport = logs.filter((l: any) => l.reportId === null);
    expect(withNullReport.length).toBeGreaterThan(0);
  });
});

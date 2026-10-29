import * as fs from 'fs';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../src/auth/roles.guard';
import { ROLES_KEY } from '../src/auth/roles.decorator';
import { IS_PUBLIC_KEY } from '../src/auth/public.decorator';
import { DeviceImportService } from '../src/imports/device-import.service';
import { ConflictResolutionService } from '../src/imports/conflict-resolution.service';
import { AuditService } from '../src/audit/audit.service';
import { MemoryPreviewStore } from '../src/audit/preview-store';
import { actorFromRequest } from '../src/audit/audit-actions';
import { ReportWorkflowService } from '../src/reports/report-workflow.service';
import { GotenbergClient } from '../src/reports/gotenberg.client';

const HEADER = 'Lokasi,Alias,Tipe Radio POC,Serial Number (SN),Subscribe Number,GSM Number,IMEI 1,IMEI 2';
const ACTOR = { userId: 'u-admin-1', role: 'ADMIN', username: 'admin' };

function multerFile(name: string, text: string): Express.Multer.File {
  const buffer = Buffer.from(text, 'utf8');
  return { originalname: name, mimetype: 'text/csv', size: buffer.length, buffer } as unknown as Express.Multer.File;
}

function row(lokasi: string, alias: string, radio: string, sn: string, sub: string, gsm: string, imei1: string, imei2: string): string {
  return [lokasi, alias, radio, sn, sub, gsm, imei1, imei2].join(',');
}

type Store = { devices: any[]; importLogs: any[]; conflicts: any[]; reportDevices: any[]; audits: any[] };

function makeStore(devices: any[] = [], reportDevices: any[] = []): Store {
  return { devices: [...devices], importLogs: [], conflicts: [], reportDevices: [...reportDevices], audits: [] };
}

function applyUpdate(rec: any, data: any) {
  for (const [k, v] of Object.entries(data)) {
    if (typeof v === 'object' && v !== null && 'increment' in (v as any)) rec[k] = (rec[k] ?? 0) + (v as any).increment;
    else rec[k] = v;
  }
  return rec;
}

function fakePrisma(store: Store, opts: { failOnSecondWrite?: boolean } = {}) {
  const cloneAll = () => ({
    devices: store.devices.map((d) => ({ ...d })),
    importLogs: store.importLogs.map((l) => ({ ...l })),
    conflicts: store.conflicts.map((c) => ({ ...c })),
    reportDevices: store.reportDevices.map((d) => ({ ...d })),
    audits: store.audits.map((a) => ({ ...a })),
  });
  let writes = 0;
  const txApi = (s: { devices: any[]; importLogs: any[]; conflicts: any[]; reportDevices: any[]; audits: any[] }) => ({
    device: {
      findMany: async () => s.devices.map((d) => ({ ...d })),
      findFirst: async ({ where }: any) => s.devices.find((d) => Object.entries(where).every(([k, v]) => (d as any)[k] === v)) || null,
      create: async ({ data }: any) => { const rec = { id: `d${s.devices.length + 1}`, ...data }; s.devices.push(rec); return rec; },
      update: async ({ where, data }: any) => {
        writes++;
        if (opts.failOnSecondWrite && writes > 1) throw new Error('simulated tx failure');
        const rec = s.devices.find((d) => d.id === where.id);
        if (!rec) throw new Error('device not found');
        return applyUpdate(rec, data);
      },
    },
    reportDevice: { findMany: async () => s.reportDevices.map((d) => ({ ...d })) },
    importLog: {
      create: async ({ data }: any) => { const rec = { id: `il${s.importLogs.length + 1}`, ...data, createdAt: new Date() }; s.importLogs.push(rec); return rec; },
      findFirst: async () => s.importLogs.find((l) => ['SUCCESS', 'SUCCESS_WITH_CONFLICTS'].includes(l.status)) || null,
      update: async ({ where, data }: any) => applyUpdate(s.importLogs.find((l) => l.id === where.id), data),
    },
    conflictRecord: {
      create: async ({ data }: any) => { const rec = { id: `c${s.conflicts.length + 1}`, ...data, resolution: 'UNRESOLVED', createdAt: new Date() }; s.conflicts.push(rec); return rec; },
      findUnique: async ({ where }: any) => s.conflicts.find((c) => c.id === where.id) || null,
      findMany: async ({ where }: any = {}) => s.conflicts.filter((c) => !where?.importLogId || c.importLogId === where.importLogId),
      count: async ({ where }: any = {}) => s.conflicts.filter((c) => !where?.importLogId || c.importLogId === where.importLogId).length,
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
    device: { ...root.device, update: root.device.update },
    auditLog: {
      create: async ({ data }: any) => { const rec = { id: `a${store.audits.length + 1}`, ...data, createdAt: new Date() }; store.audits.push(rec); return rec; },
      findMany: async ({ where }: any = {}) => store.audits.filter((a) => Object.entries(where).every(([k, v]) => (a as any)[k] === v)),
      count: async () => store.audits.length,
    },
    $transaction: async (cb: any) => {
      const staged = cloneAll();
      try {
        const res = await cb(txApi(staged));
        store.devices = staged.devices; store.importLogs = staged.importLogs; store.conflicts = staged.conflicts;
        store.reportDevices = staged.reportDevices; store.audits = staged.audits;
        return res;
      } catch (e) { throw e; }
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
  const ctx = { getHandler: () => ({}), getClass: () => ({}), switchToHttp: () => ({ getRequest: () => ({ user: userRole ? { role: userRole, userId: 'u1' } : undefined }) }) } as any;
  try { return (guard.canActivate(ctx) as boolean) === true; } catch { return false; }
}

function seedConflictedStore() {
  const existing = [{
    id: 'd0', aliasRaw: '(REG 1) LAMP_OMM', aliasNormalized: '(REG 1) LAMP_OMM', location: 'Lampung',
    radioType: 'PNC460 UL', serialNumber: 'SNX1', subscribeNumber: '0000163',
    gsmNumber: '08110000001', imei1: '864793069120363', imei2: '864793069120371',
  }];
  const store = makeStore(existing, [{ id: 'rd1', reportId: 'r1', subscribeNumberRaw: '0000163', locationRaw: 'Lampung' }]);
  return store;
}

const CONFLICT_CSV = `${HEADER}\n${row('Lampung Selatan', '(REG 1) LAMP_OMM', 'PNC460 UL', 'SNX1', '0000163', '08110000001', '864793069120363', '864793069120371')}`;

async function importWithConflict(store: Store) {
  const prisma = fakePrisma(store);
  const svc = new DeviceImportService(prisma, new AuditService(prisma), new MemoryPreviewStore());
  const res = await svc.importDevices(multerFile('c.csv', CONFLICT_CSV), undefined, ACTOR);
  return { prisma, svc, res };
}

describe('PLAN P — Audit trail + conflict resolution (20 cases)', () => {
  test('1. authenticated actor attribution (audit uses server actor, not body)', async () => {
    const store = makeStore();
    const prisma = fakePrisma(store);
    const svc = new DeviceImportService(prisma, new AuditService(prisma), new MemoryPreviewStore());
    await svc.previewDevices(multerFile('p.csv', `${HEADER}\n${row('Lampung', 'A', 'PNC460 UL', 'S1', '0000163', '08110000001', '864793069120363', '864793069120371')}`), ACTOR);
    expect(store.audits).toHaveLength(1);
    expect(store.audits[0].actorUserId).toBe('u-admin-1');
    expect(store.audits[0].action).toBe('IMPORT_PREVIEW');
  });

  test('2. actor cannot be supplied by request body (controller blocks decidedBy/actor fields)', () => {
    const s = fs.readFileSync('src/imports/imports.controller.ts', 'utf-8');
    expect(s).toContain('ACTOR_SPOOFING_BLOCKED');
    expect(s).toContain('actorFromRequest(req)');
    expect(() => actorFromRequest({})).toThrow();
    expect(actorFromRequest({ user: { userId: 'u1', role: 'ADMIN' } }).userId).toBe('u1');
  });

  test('3. IMPORT_PREVIEW audit recorded with file metadata', async () => {
    const store = makeStore();
    const prisma = fakePrisma(store);
    const svc = new DeviceImportService(prisma, new AuditService(prisma), new MemoryPreviewStore());
    await svc.previewDevices(multerFile('p.csv', `${HEADER}\n${row('Lampung', 'A', 'PNC460 UL', 'S1', '0000163', '08110000001', '864793069120363', '864793069120371')}`), ACTOR);
    const meta = JSON.parse(store.audits[0].metadata);
    expect(meta.rowCount).toBe(1);
    expect(meta.fileHash).toHaveLength(64);
  });

  test('4. IMPORT_EXECUTED + CONFLICT_DETECTED audits on import with conflicts', async () => {
    const store = seedConflictedStore();
    await importWithConflict(store);
    const actions = store.audits.map((a) => a.action);
    expect(actions).toContain('IMPORT_EXECUTED');
    expect(actions).toContain('CONFLICT_DETECTED');
    const exec = store.audits.find((a) => a.action === 'IMPORT_EXECUTED');
    expect(JSON.parse(exec.metadata).fileHash).toHaveLength(64);
  });

  test('5. IMPORT_REUSED audit on repeated hash, no duplicate mutation', async () => {
    const store = makeStore();
    const prisma = fakePrisma(store);
    const audit = new AuditService(prisma);
    const svc = new DeviceImportService(prisma, audit, new MemoryPreviewStore());
    const csv = `${HEADER}\n${row('Lampung', 'A', 'PNC460 UL', 'S1', '0000163', '08110000001', '864793069120363', '864793069120371')}`;
    const first = await svc.importDevices(multerFile('a.csv', csv), undefined, ACTOR);
    const second = await svc.importDevices(multerFile('a.csv', csv), undefined, ACTOR);
    expect(second.reused).toBe(true);
    expect(second.importId).toBe(first.importId);
    expect(store.audits.map((a) => a.action)).toContain('IMPORT_REUSED');
    expect(store.devices).toHaveLength(1);
  });

  test('6. CONFLICT_DETECTED recorded once per import (not per retry of reused import)', async () => {
    const store = seedConflictedStore();
    const { svc } = await importWithConflict(store);
    const before = store.audits.filter((a) => a.action === 'CONFLICT_DETECTED').length;
    await svc.importDevices(multerFile('c.csv', CONFLICT_CSV), undefined, ACTOR);
    expect(store.audits.filter((a) => a.action === 'CONFLICT_DETECTED')).toHaveLength(before);
  });

  test('7. KEEP_EXISTING resolution preserves master + audits', async () => {
    const store = seedConflictedStore();
    const prisma = fakePrisma(store);
    await new DeviceImportService(prisma, new AuditService(prisma), new MemoryPreviewStore()).importDevices(multerFile('c.csv', CONFLICT_CSV), undefined, ACTOR);
    const conflict = store.conflicts.find((c) => c.fieldName === 'MASTER_DATA_CONFLICT:LOCATION_CHANGED');
    const resolver = new ConflictResolutionService(prisma, new AuditService(prisma));
    const out = await resolver.resolve({ importId: conflict.importLogId, conflictId: conflict.id, resolution: 'KEEP_EXISTING', actor: ACTOR });
    expect(out.result).toBe('RESOLVED');
    expect(store.devices.find((d) => d.subscribeNumber === '0000163').location).toBe('Lampung');
    expect(store.conflicts.find((c) => c.id === conflict.id).resolution).toBe('RESOLVED');
  });

  test('8. ACCEPT_SOURCE updates master with before/after audit, snapshot untouched', async () => {
    const store = seedConflictedStore();
    const beforeSnap = JSON.stringify(store.reportDevices);
    const prisma = fakePrisma(store);
    await new DeviceImportService(prisma, new AuditService(prisma), new MemoryPreviewStore()).importDevices(multerFile('c.csv', CONFLICT_CSV), undefined, ACTOR);
    const conflict = store.conflicts.find((c) => c.fieldName === 'MASTER_DATA_CONFLICT:LOCATION_CHANGED');
    const resolver = new ConflictResolutionService(prisma, new AuditService(prisma));
    const out = await resolver.resolve({ importId: conflict.importLogId, conflictId: conflict.id, resolution: 'ACCEPT_SOURCE', actor: ACTOR });
    expect(out.before).toEqual({ location: 'Lampung' });
    expect(out.after).toEqual({ location: 'Lampung Selatan' });
    expect(store.devices.find((d) => d.subscribeNumber === '0000163').location).toBe('Lampung Selatan');
    expect(JSON.stringify(store.reportDevices)).toBe(beforeSnap);
    const audit = store.audits.find((a) => a.action === 'CONFLICT_RESOLVED' && a.entityId === conflict.id);
    expect(JSON.parse(audit.metadata).after).toEqual({ location: 'Lampung Selatan' });
  });

  test('9. MARK_AS_REVIEWED acknowledges without data change', async () => {
    const store = seedConflictedStore();
    const prisma = fakePrisma(store);
    await new DeviceImportService(prisma, new AuditService(prisma), new MemoryPreviewStore()).importDevices(multerFile('c.csv', CONFLICT_CSV), undefined, ACTOR);
    const conflict = store.conflicts.find((c) => c.fieldName === 'MASTER_DATA_CONFLICT:LOCATION_CHANGED');
    const resolver = new ConflictResolutionService(prisma, new AuditService(prisma));
    const out = await resolver.resolve({ importId: conflict.importLogId, conflictId: conflict.id, resolution: 'MARK_AS_REVIEWED', actor: ACTOR });
    expect(out.result).toBe('REVIEWED');
    expect(store.devices.find((d) => d.subscribeNumber === '0000163').location).toBe('Lampung');
    expect(store.conflicts.find((c) => c.id === conflict.id).resolution).toBe('REVIEWED');
  });

  test('10. unauthorized resolution blocked (VIEWER denied; ADMIN/PIC per preserved policy)', () => {
    const s = fs.readFileSync('src/imports/imports.controller.ts', 'utf-8');
    expect(s).toContain(":id/conflicts/:cid/resolve");
    expect(guardAllows(['ADMIN', 'PIC'], 'VIEWER')).toBe(false);
    expect(guardAllows(['ADMIN', 'PIC'], 'PIC')).toBe(true);
    expect(guardAllows(['ADMIN', 'PIC'], 'ADMIN')).toBe(true);
  });

  test('11. IDOR blocked (conflict scoped to import)', async () => {
    const store = seedConflictedStore();
    const prisma = fakePrisma(store);
    await new DeviceImportService(prisma, new AuditService(prisma), new MemoryPreviewStore()).importDevices(multerFile('c.csv', CONFLICT_CSV), undefined, ACTOR);
    const conflict = store.conflicts[0];
    const resolver = new ConflictResolutionService(prisma, new AuditService(prisma));
    await expect(resolver.resolve({ importId: 'other-import', conflictId: conflict.id, resolution: 'KEEP_EXISTING', actor: ACTOR })).rejects.toThrow();
  });

  test('12. double resolution blocked (second caller gets conflict error)', async () => {
    const store = seedConflictedStore();
    const prisma = fakePrisma(store);
    await new DeviceImportService(prisma, new AuditService(prisma), new MemoryPreviewStore()).importDevices(multerFile('c.csv', CONFLICT_CSV), undefined, ACTOR);
    const conflict = store.conflicts.find((c) => c.fieldName === 'MASTER_DATA_CONFLICT:LOCATION_CHANGED');
    const resolver = new ConflictResolutionService(prisma, new AuditService(prisma));
    await resolver.resolve({ importId: conflict.importLogId, conflictId: conflict.id, resolution: 'KEEP_EXISTING', actor: ACTOR });
    await expect(resolver.resolve({ importId: conflict.importLogId, conflictId: conflict.id, resolution: 'KEEP_EXISTING', actor: ACTOR })).rejects.toThrow();
    expect(store.conflicts.find((c) => c.id === conflict.id).resolvedBy).toBe('u-admin-1');
  });

  test('13. transaction rollback on resolution failure (no partial mutation)', async () => {
    const twoFieldCsv = `${HEADER}\n${row('Lampung Selatan', '(REG 1) LAMP_OMM', 'PNC460 UL', 'SNX1', '0000163', '08119999999', '864793069120363', '864793069120371')}`;
    const store = seedConflictedStore();
    const prisma = fakePrisma(store, { failOnSecondWrite: true });
    await new DeviceImportService(prisma, new AuditService(prisma), new MemoryPreviewStore()).importDevices(multerFile('c.csv', twoFieldCsv), undefined, ACTOR);
    const conflicts = store.conflicts.filter((c) => c.fieldName.startsWith('MASTER_DATA_CONFLICT'));
    expect(conflicts.length).toBeGreaterThan(1);
    const resolver = new ConflictResolutionService(prisma, new AuditService(prisma));
    await resolver.resolve({ importId: conflicts[0].importLogId, conflictId: conflicts[0].id, resolution: 'ACCEPT_SOURCE', actor: ACTOR });
    const beforeDevice = JSON.stringify(store.devices.find((d) => d.subscribeNumber === '0000163'));
    const beforeAudits = store.audits.length;
    await expect(resolver.resolve({ importId: conflicts[1].importLogId, conflictId: conflicts[1].id, resolution: 'ACCEPT_SOURCE', actor: ACTOR })).rejects.toThrow();
    expect(store.conflicts.find((c) => c.id === conflicts[1].id).resolution).toBe('UNRESOLVED');
    expect(JSON.stringify(store.devices.find((d) => d.subscribeNumber === '0000163'))).toBe(beforeDevice);
    expect(store.audits.length).toBe(beforeAudits);
  });

  test('14. before/after metadata reflects actual persisted states', async () => {
    const store = seedConflictedStore();
    const prisma = fakePrisma(store);
    await new DeviceImportService(prisma, new AuditService(prisma), new MemoryPreviewStore()).importDevices(multerFile('c.csv', CONFLICT_CSV), undefined, ACTOR);
    const conflict = store.conflicts.find((c) => c.fieldName === 'MASTER_DATA_CONFLICT:LOCATION_CHANGED');
    const resolver = new ConflictResolutionService(prisma, new AuditService(prisma));
    const out = await resolver.resolve({ importId: conflict.importLogId, conflictId: conflict.id, resolution: 'ACCEPT_SOURCE', actor: ACTOR });
    expect(out.before).toEqual({ location: 'Lampung' });
    expect(out.after).toEqual({ location: 'Lampung Selatan' });
    expect(store.devices.find((d) => d.subscribeNumber === '0000163').location).toBe((out.after as any).location);
  });

  test('15. master Device update only via explicit resolution (import never overwrites)', async () => {
    const store = seedConflictedStore();
    await importWithConflict(store);
    expect(store.devices.find((d) => d.subscribeNumber === '0000163').location).toBe('Lampung');
  });

  test('16. ReportDevice snapshot unchanged after ACCEPT_SOURCE', async () => {
    const store = seedConflictedStore();
    const before = JSON.stringify(store.reportDevices);
    const prisma = fakePrisma(store);
    await new DeviceImportService(prisma, new AuditService(prisma), new MemoryPreviewStore()).importDevices(multerFile('c.csv', CONFLICT_CSV), undefined, ACTOR);
    const conflict = store.conflicts.find((c) => c.fieldName === 'MASTER_DATA_CONFLICT:LOCATION_CHANGED');
    await new ConflictResolutionService(prisma, new AuditService(prisma)).resolve({ importId: conflict.importLogId, conflictId: conflict.id, resolution: 'ACCEPT_SOURCE', actor: ACTOR });
    expect(JSON.stringify(store.reportDevices)).toBe(before);
  });

  test('17. audit immutability (no update/delete API surface)', () => {
    const ctrl = fs.readFileSync('src/audit/audit.controller.ts', 'utf-8');
    expect(ctrl).not.toMatch(/@(Post|Patch|Put|Delete)\(/);
    const svc = fs.readFileSync('src/audit/audit.service.ts', 'utf-8');
    expect(svc).not.toContain('auditLog.update');
    expect(svc).not.toContain('auditLog.delete');
  });

  test('18. domain ambiguity cannot be auto-corrected (FILE_SOURCE conflicts reject ACCEPT_SOURCE)', async () => {
    const store = makeStore();
    const prisma = fakePrisma(store);
    await new DeviceImportService(prisma, new AuditService(prisma), new MemoryPreviewStore()).importDevices(
      multerFile('bad.csv', `${HEADER}\n${row('Lampung', 'VALID_ONE', 'PNC460 UL', 'SNV1', '0000199', '08110000009', '864793069120363', '864793069120371')}\nLampung,,PNC460 UL,SNX9,0000999,08110000009,864793069120363,864793069120371`), undefined, ACTOR);
    const fileConflict = store.conflicts.find((c) => c.fieldName.startsWith('FILE_SOURCE_CONFLICT'));
    expect(fileConflict).toBeDefined();
    const resolver = new ConflictResolutionService(prisma, new AuditService(prisma));
    await expect(resolver.resolve({ importId: fileConflict.importLogId, conflictId: fileConflict.id, resolution: 'ACCEPT_SOURCE', actor: ACTOR })).rejects.toThrow();
    expect(store.conflicts.find((c) => c.id === fileConflict.id).resolution).toBe('UNRESOLVED');
  });

  test('19. reused import does not duplicate mutation or detection audit', async () => {
    const store = makeStore();
    const prisma = fakePrisma(store);
    const svc = new DeviceImportService(prisma, new AuditService(prisma), new MemoryPreviewStore());
    const csv = `${HEADER}\n${row('Lampung', 'A', 'PNC460 UL', 'S1', '0000163', '08110000001', '864793069120363', '864793069120371')}`;
    await svc.importDevices(multerFile('a.csv', csv), undefined, ACTOR);
    const counts = () => ({ devices: store.devices.length, exec: store.audits.filter((a) => a.action === 'IMPORT_EXECUTED').length });
    const before = counts();
    await svc.importDevices(multerFile('a.csv', csv), undefined, ACTOR);
    expect(counts()).toEqual({ devices: before.devices, exec: before.exec });
    expect(store.audits.filter((a) => a.action === 'IMPORT_REUSED')).toHaveLength(1);
  });

  test('20. audit contains correct authenticated actor + report lifecycle hooks exist', async () => {
    const store = seedConflictedStore();
    await importWithConflict(store);
    for (const a of store.audits) {
      expect(a.actorUserId).toBe('u-admin-1');
      expect(a.actorRole).toBe('ADMIN');
    }
    const wf = fs.readFileSync('src/reports/report-workflow.service.ts', 'utf-8');
    expect(wf).toContain('REPORT_VALIDATED');
    expect(wf).toContain('REPORT_GENERATED');
    const rep = fs.readFileSync('src/reports/reports.service.ts', 'utf-8');
    expect(rep).toContain('REPORT_ARCHIVED');
    const prisma = fakePrisma(makeStore());
    const validation = { validateReport: async () => ({ reportId: 'r1', passed: true, overallStatus: 'READY', checks: [{ id: 'x', status: 'PASS', message: 'ok' }], validatedAt: new Date().toISOString() }) } as any;
    const workflow = new ReportWorkflowService(prisma, validation, {} as any, {} as any, {} as any, new GotenbergClient(), new AuditService(prisma));
    const res = await workflow.validateReport('r1', ACTOR);
    expect(res.passed).toBe(true);
  });

  test('21. PIC cannot ACCEPT_SOURCE conflict for device outside assigned areas', async () => {
    const existing = [{
      id: 'd0', aliasRaw: '(REG 1) MDN_OMM', aliasNormalized: '(REG 1) MDN_OMM', location: 'Medan',
      radioType: 'PNC460 UL', serialNumber: 'SNX1', subscribeNumber: '0000163',
      gsmNumber: '08110000001', imei1: '864793069120363', imei2: '864793069120371',
    }];
    const store = makeStore(existing, [{ id: 'rd1', reportId: 'r1', subscribeNumberRaw: '0000163', locationRaw: 'Medan' }]);
    const prisma = fakePrisma(store);
    (prisma as any).report.findUnique = async ({ where }: any) => ({ id: where.id, status: 'DRAFT', reportVersion: 1, area: 'MEDAN' });
    const medanCsv = `${HEADER}\n${row('Medan Kota', '(REG 1) MDN_OMM', 'PNC460 UL', 'SNX1', '0000163', '08110000001', '864793069120363', '864793069120371')}`;
    await new DeviceImportService(prisma, new AuditService(prisma), new MemoryPreviewStore()).importDevices(multerFile('c.csv', medanCsv), undefined, ACTOR);
    const conflict = store.conflicts.find((c) => c.fieldName === 'MASTER_DATA_CONFLICT:LOCATION_CHANGED');
    expect(conflict).toBeDefined();
    const picActor = { userId: 'u-pic-lamp', role: 'PIC', username: 'pic_lampung' };
    const resolver = new ConflictResolutionService(prisma, new AuditService(prisma));
    await expect(resolver.resolve({
      importId: conflict.importLogId,
      conflictId: conflict.id,
      resolution: 'ACCEPT_SOURCE',
      actor: picActor,
      allowedAreas: ['LAMPUNG'],
    })).rejects.toThrow(/AREA_ACCESS_DENIED|cannot resolve conflict/);
    expect(store.devices.find((d) => d.subscribeNumber === '0000163').location).toBe('Medan');
    expect(store.conflicts.find((c) => c.id === conflict.id).resolution).toBe('UNRESOLVED');
  });
});

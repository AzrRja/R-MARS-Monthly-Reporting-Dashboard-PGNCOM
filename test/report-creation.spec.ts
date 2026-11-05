import { ReportsService } from '../src/reports/reports.service';
import { resolveActiveTemplate } from '../src/report-generator/template-registry';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateReportDto } from '../src/reports/dto/create-report.dto';

const REAL_HASH = '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c';

const ACTIVE_AREAS = ['LAMPUNG', 'MEDAN', 'BATAM', 'DUMAI', 'PALEMBANG'];

const REPORT_TITLE = 'Monthly Report Region 1';

function fakePrisma(existing: any[] = []) {
  const store = [...existing];
  return {
    area: {
      findFirst: async ({ where }: any) =>
        where.isActive && ACTIVE_AREAS.includes(where.code) ? { code: where.code } : null,
    },
    report: {
      findFirst: async ({ where }: any) =>
        store.find((r) => r.area === where.area) || null,
      create: async ({ data }: any) => {
        const rec = { id: `r${store.length + 1}`, ...data };
        store.push(rec);
        return rec;
      },
    },
    _store: store,
  } as any;
}

describe('PLAN T.2 — Report creation hardening', () => {
  test('server resolves template identity from registry (ignores client value)', async () => {
    const svc = new ReportsService(fakePrisma());
    const created = await svc.create({
      region: 'REGION I', area: 'LAMPUNG', periodStart: '2026-08-21', periodEnd: '2026-09-20',
      contractNumber: '061200.PK/HK.02/OMM/2024', templateVersion: 'abc',
    } as any);
    expect(created.templateVersion).toBe(REAL_HASH);
  });

  test('fake templateVersion "fake" never persisted', async () => {
    const prisma = fakePrisma();
    const svc = new ReportsService(prisma);
    await svc.create({
      region: 'REGION I', area: 'LAMPUNG', periodStart: '2026-08-21', periodEnd: '2026-09-20',
      templateVersion: 'fake',
    } as any);
    expect(prisma._store[0].templateVersion).toBe(REAL_HASH);
    expect(prisma._store[0].templateVersion).not.toBe('fake');
  });

  test('registry exposes pinned identity', () => {
    const id = resolveActiveTemplate();
    expect(id.templateId).toBe('monthly-report-template-v2');
    expect(id.templateVersion).toBe('2.0.0');
    expect(id.templateHash).toBe(REAL_HASH);
    expect(id.shortHash).toContain('8a766773');
  });

  test('contract segments canonicalized (whitespace trimmed, joined)', async () => {
    const prisma = fakePrisma();
    const svc = new ReportsService(prisma);
    const created = await svc.create({
      region: 'REGION I', area: 'LAMPUNG', periodStart: '2026-08-21', periodEnd: '2026-09-20',
      contractNumber: ' 061200.PK/HK.02/OMM/ 2024 ',
    } as any);
    expect(created.contractNumber).toBe('061200.PK/HK.02/OMM/2024');
  });

  test('empty contract segment rejected', async () => {
    const svc = new ReportsService(fakePrisma());
    await expect(svc.create({
      region: 'REGION I', area: 'LAMPUNG', periodStart: '2026-08-21', periodEnd: '2026-09-20',
      contractNumber: '061200./OMM/2024',
    } as any)).rejects.toThrow();
  });

  test('periodEnd < periodStart rejected', async () => {
    const svc = new ReportsService(fakePrisma());
    await expect(svc.create({
      region: 'REGION I', area: 'LAMPUNG', periodStart: '2026-09-20', periodEnd: '2026-08-21',
    } as any)).rejects.toThrow();
  });

  test('invalid date rejected', async () => {
    const svc = new ReportsService(fakePrisma());
    await expect(svc.create({
      region: 'REGION I', area: 'LAMPUNG', periodStart: 'not-a-date', periodEnd: '2026-09-20',
    } as any)).rejects.toThrow();
  });

  test('DTO accepts missing templateVersion (server-owned)', async () => {
    const dto = plainToInstance(CreateReportDto, {
      region: 'REGION I', area: 'LAMPUNG', periodStart: '2026-08-21', periodEnd: '2026-09-20',
    });
    expect((await validate(dto)).length).toBe(0);
  });

  test('generation identity still uses server template hash', () => {
    const src = require('fs').readFileSync('src/reports/report-workflow.service.ts', 'utf-8');
    expect(src).toContain('this.tpl.loadZip()');
    expect(src).toContain('templateVersion === templateHash');
  });

  test('invalid area code rejected (never silently created)', async () => {
    const svc = new ReportsService(fakePrisma());
    await expect(svc.create({
      region: 'REGION I', area: 'NOWHERE', periodStart: '2026-08-21', periodEnd: '2026-09-20',
    } as any)).rejects.toThrow();
  });

  test('area code canonicalized from registry (no duplicate representations)', async () => {
    const prisma = fakePrisma();
    const svc = new ReportsService(prisma);
    const created = await svc.create({
      region: 'REGION I', area: 'MEDAN', periodStart: '2026-08-21', periodEnd: '2026-09-20',
    } as any);
    expect(created.area).toBe('MEDAN');
  });

  test('areas endpoint returns active registry (source inspection)', () => {
    const src = require('fs').readFileSync('src/areas/areas.controller.ts', 'utf-8');
    expect(src).toContain("@Controller('areas')");
    expect(src).toContain("@Roles('ADMIN', 'PIC', 'VIEWER')");
    const svc = require('fs').readFileSync('src/areas/areas.service.ts', 'utf-8');
    expect(svc).toContain('isActive: true');
  });

  test('existing LAMPUNG reports remain compatible (snapshot strategy preserved)', () => {
    const svc = require('fs').readFileSync('src/reports/reports.service.ts', 'utf-8');
    expect(svc).toContain('area: areaRec.code');
  });

  test('T.7 canonical title persisted, client title ignored', async () => {
    const svc = new ReportsService(fakePrisma());
    const created = await svc.create({
      region: 'REGION I', area: 'LAMPUNG', periodStart: '2026-08-21', periodEnd: '2026-09-20',
      title: 'HACKED TITLE',
    } as any);
    expect(created.title).toBe(REPORT_TITLE);
  });
});

describe('Snapshot Authorization (defense-in-depth)', () => {
  function makeSnapshotPrisma(reports: any[], devices: any[] = []) {
    const prisma = {
      report: {
        findUnique: async ({ where }: any) => reports.find(r => r.id === where.id) || null,
        update: async ({ where, data }: any) => {
          const r = reports.find(r => r.id === where.id);
          if (r && data.reportVersion?.increment) r.reportVersion = (r.reportVersion || 0) + data.reportVersion.increment;
          return r;
        },
      },
      device: { findMany: async () => devices },
      reportDevice: {
        deleteMany: async () => ({ count: 0 }),
        createMany: async ({ data }: any) => ({ count: data.length }),
        findMany: async ({ where }: any) => [],
      },
      reportFile: { deleteMany: async () => ({ count: 0 }) },
      // Both Prisma transaction shapes: ReportsService uses the interactive
      // callback form so the replacement snapshot commits atomically.
      $transaction: async (arg: any) => {
        if (typeof arg === 'function') return arg(prisma);
        for (const op of arg) await op;
      },
    } as any;
    return prisma;
  }

  const lampReport = { id: 'r-lamp', area: 'LAMPUNG', reportVersion: 1 };
  const medanReport = { id: 'r-med', area: 'MEDAN', reportVersion: 1 };

  it('ADMIN can snapshot any report', async () => {
    const prisma = makeSnapshotPrisma([lampReport, medanReport]);
    const svc = new ReportsService(prisma);
    const result = await svc.snapshotReport('r-med', { role: 'ADMIN' });
    expect(result).toBeDefined();
  });

  it('PIC can snapshot report in assigned area', async () => {
    const prisma = makeSnapshotPrisma([lampReport]);
    const svc = new ReportsService(prisma);
    const result = await svc.snapshotReport('r-lamp', { role: 'PIC', allowedAreas: ['LAMPUNG'] });
    expect(result).toBeDefined();
  });

  it('PIC cannot snapshot report in another area', async () => {
    const prisma = makeSnapshotPrisma([lampReport, medanReport]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReport('r-med', { role: 'PIC', allowedAreas: ['LAMPUNG'] }))
      .rejects.toThrow('No access to this report');
  });

  it('VIEWER is denied at service layer', async () => {
    const prisma = makeSnapshotPrisma([lampReport]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReport('r-lamp', { role: 'VIEWER', allowedAreas: ['LAMPUNG'] }))
      .rejects.toThrow('No access to this report');
  });

  it('PIC with no areas is denied', async () => {
    const prisma = makeSnapshotPrisma([lampReport]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReport('r-lamp', { role: 'PIC', allowedAreas: [] }))
      .rejects.toThrow('No access to this report');
  });

  it('PIC with undefined allowedAreas is denied', async () => {
    const prisma = makeSnapshotPrisma([lampReport]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReport('r-lamp', { role: 'PIC' }))
      .rejects.toThrow('No access to this report');
  });

  it('case-insensitive area matching succeeds', async () => {
    const prisma = makeSnapshotPrisma([lampReport]);
    const svc = new ReportsService(prisma);
    const result = await svc.snapshotReport('r-lamp', { role: 'PIC', allowedAreas: ['lampung'] });
    expect(result).toBeDefined();
  });

  it('null report area denies non-ADMIN', async () => {
    const nullAreaReport = { id: 'r-null', area: null, reportVersion: 1 };
    const prisma = makeSnapshotPrisma([nullAreaReport]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReport('r-null', { role: 'PIC', allowedAreas: ['LAMPUNG'] }))
      .rejects.toThrow('No access to this report');
  });

  it('empty string report area denies non-ADMIN', async () => {
    const emptyAreaReport = { id: 'r-empty', area: '', reportVersion: 1 };
    const prisma = makeSnapshotPrisma([emptyAreaReport]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReport('r-empty', { role: 'PIC', allowedAreas: ['LAMPUNG'] }))
      .rejects.toThrow('No access to this report');
  });

  it('invalid area JAMBI report inaccessible to valid-area PIC', async () => {
    const jambiReport = { id: 'r-jambi', area: 'JAMBI', reportVersion: 1 };
    const prisma = makeSnapshotPrisma([jambiReport]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReport('r-jambi', { role: 'PIC', allowedAreas: ['LAMPUNG'] }))
      .rejects.toThrow('No access to this report');
  });

  it('invalid area BENGKULU report inaccessible to valid-area PIC', async () => {
    const bklReport = { id: 'r-bkl', area: 'BENGKULU', reportVersion: 1 };
    const prisma = makeSnapshotPrisma([bklReport]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReport('r-bkl', { role: 'PIC', allowedAreas: ['LAMPUNG'] }))
      .rejects.toThrow('No access to this report');
  });

  it('unauthorized snapshot does not modify data', async () => {
    let transactionCalled = false;
    const prisma = makeSnapshotPrisma([lampReport, medanReport]);
    prisma.$transaction = async () => { transactionCalled = true; };
    const svc = new ReportsService(prisma);
    try {
      await svc.snapshotReport('r-med', { role: 'PIC', allowedAreas: ['LAMPUNG'] });
    } catch {}
    expect(transactionCalled).toBe(false);
  });

  it('snapshotReportInternal works without user context', async () => {
    const prisma = makeSnapshotPrisma([lampReport]);
    const svc = new ReportsService(prisma);
    const result = await svc.snapshotReportInternal('r-lamp');
    expect(result).toBeDefined();
  });

  it('snapshotReportInternal still rejects missing report', async () => {
    const prisma = makeSnapshotPrisma([]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReportInternal('nonexistent'))
      .rejects.toThrow('report not found');
  });
});

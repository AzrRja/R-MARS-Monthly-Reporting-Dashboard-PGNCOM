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

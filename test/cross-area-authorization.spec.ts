import { ForbiddenException } from '@nestjs/common';
import { ReportsController } from '../src/reports/reports.controller';
import { ReportsService } from '../src/reports/reports.service';
import { ReportWorkflowController } from '../src/reports/report-workflow.controller';
import { ReportWorkflowService } from '../src/reports/report-workflow.service';

// `@nestjs/passport` ships ESM which Jest's node_modules transformIgnorePatterns
// does not transform. The guards are never exercised here (controllers are
// invoked directly), so a mixin stub is sufficient to load the module graph.
jest.mock('@nestjs/passport', () => ({
  AuthGuard: () => class {
    canActivate() { return true; }
  },
}));

/**
 * Cross-area authorization at the controller boundary.
 *
 * These tests exercise the actual controller methods (not service internals) so
 * they prove that an unauthorized request is rejected with the established 403
 * error and that no downstream write is ever reached.
 */

const MEDAN_REPORT = {
  id: 'r-med', region: 'REGION I', area: 'MEDAN',
  periodStart: new Date('2026-08-21'), periodEnd: new Date('2026-09-20'),
  contractNumber: '061200.PK/HK.02/OMM/2024', templateVersion: '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c',
  reportVersion: 1, status: 'DRAFT', generatedAt: null, createdAt: new Date(), updatedAt: new Date(),
};

const LAMPUNG_REPORT = {
  ...MEDAN_REPORT, id: 'r-lamp', area: 'LAMPUNG',
};

function fakePrismaForReports(reports: any[]) {
  let transactionCalls = 0;
  const prisma = {
    report: {
      findUnique: async ({ where }: any) => reports.find(r => r.id === where.id) || null,
      findMany: async ({ where }: any = {}) => {
        const inAreas = where?.area?.in as string[] | undefined;
        return reports.filter(r => !inAreas || inAreas.some(a => a.toUpperCase() === String(r.area).toUpperCase()));
      },
      update: async ({ where, data }: any) => {
        const r = reports.find(x => x.id === where.id);
        if (r && data.reportVersion?.increment) r.reportVersion += data.reportVersion.increment;
        return r;
      },
    },
    reportDevice: {
      deleteMany: async () => ({ count: 0 }),
      createMany: async () => ({ count: 0 }),
      findMany: async () => [],
    },
    reportFile: { deleteMany: async () => ({ count: 0 }) },
    device: { findMany: async () => [] },
    area: { findFirst: async ({ where }: any) => ({ code: where.code }) },
    // Supports both Prisma transaction shapes. ReportsService uses the
    // interactive/callback form (as do device-import, conflict-resolution,
    // devices and report-generator); other callers in this repo pass an array.
    $transaction: async (arg: any) => {
      transactionCalls++;
      if (typeof arg === 'function') return arg(prisma);
      for (const op of arg) await op;
    },
    _transactionCalls: () => transactionCalls,
  } as any;
  return prisma;
}

function picLampung() {
  return { userId: 'u-pic-lamp', role: 'PIC', username: 'pic_lampung', allowedAreas: ['LAMPUNG'] };
}

function adminUser() {
  return { userId: 'u-admin', role: 'ADMIN', username: 'admin' };
}

describe('Cross-area authorization — report generation', () => {
  it('PIC(LAMPUNG) cannot generate a MEDAN report → 403', async () => {
    const prisma = fakePrismaForReports([MEDAN_REPORT]);
    let workflowCalled = false;
    const workflowStub = {
      generateReport: async () => { workflowCalled = true; return { reportId: 'r-med', status: 'GENERATED' } as any; },
      validateReport: async () => ({ passed: true } as any),
    } as unknown as ReportWorkflowService;
    const controller = new ReportWorkflowController(workflowStub, prisma);
    const req = { user: picLampung() } as any;

    await expect(controller.generate('r-med', req)).rejects.toThrow(ForbiddenException);
    // No downstream generation write may occur.
    expect(workflowCalled).toBe(false);
  });

  it('PIC(LAMPUNG) cannot validate a MEDAN report → 403', async () => {
    const prisma = fakePrismaForReports([MEDAN_REPORT]);
    let workflowCalled = false;
    const workflowStub = {
      generateReport: async () => { workflowCalled = true; return {} as any; },
      validateReport: async () => { workflowCalled = true; return { passed: true } as any; },
    } as unknown as ReportWorkflowService;
    const controller = new ReportWorkflowController(workflowStub, prisma);
    const req = { user: picLampung() } as any;

    await expect(controller.validate('r-med', req)).rejects.toThrow(ForbiddenException);
    expect(workflowCalled).toBe(false);
  });

  it('PIC(LAMPUNG) cannot list files for a MEDAN report → 403', async () => {
    const prisma = fakePrismaForReports([MEDAN_REPORT]);
    const workflowStub = { getFiles: async () => [] } as unknown as ReportWorkflowService;
    const controller = new ReportWorkflowController(workflowStub, prisma);
    const req = { user: picLampung() } as any;

    await expect(controller.files('r-med', req)).rejects.toThrow(ForbiddenException);
  });

  it('ADMIN can generate a MEDAN report (cross-area preserved)', async () => {
    const prisma = fakePrismaForReports([MEDAN_REPORT]);
    let workflowCalled = false;
    const workflowStub = {
      generateReport: async () => { workflowCalled = true; return { reportId: 'r-med', status: 'GENERATED', reused: false, reportFile: null, sourceHash: 'h', generatedHash: null, validation: {}, reportVersion: 1 } as any; },
      validateReport: async () => ({ passed: true } as any),
    } as unknown as ReportWorkflowService;
    const controller = new ReportWorkflowController(workflowStub, prisma);
    const req = { user: adminUser() } as any;

    const res = await controller.generate('r-med', req);
    expect(workflowCalled).toBe(true);
    expect(res.status).toBe('GENERATED');
  });

  it('PIC(LAMPUNG) can generate a LAMPUNG report (assigned area preserved)', async () => {
    const prisma = fakePrismaForReports([LAMPUNG_REPORT]);
    let workflowCalled = false;
    const workflowStub = {
      generateReport: async () => { workflowCalled = true; return { reportId: 'r-lamp', status: 'GENERATED', reused: false, reportFile: null, sourceHash: 'h', generatedHash: null, validation: {}, reportVersion: 1 } as any; },
      validateReport: async () => ({ passed: true } as any),
    } as unknown as ReportWorkflowService;
    const controller = new ReportWorkflowController(workflowStub, prisma);
    const req = { user: picLampung() } as any;

    const res = await controller.generate('r-lamp', req);
    expect(workflowCalled).toBe(true);
    expect(res.status).toBe('GENERATED');
  });

  it('PIC with no assigned areas cannot generate any report → 403', async () => {
    const prisma = fakePrismaForReports([LAMPUNG_REPORT]);
    let workflowCalled = false;
    const workflowStub = {
      generateReport: async () => { workflowCalled = true; return {} as any; },
      validateReport: async () => ({ passed: true } as any),
    } as unknown as ReportWorkflowService;
    const controller = new ReportWorkflowController(workflowStub, prisma);
    const req = { user: { userId: 'u-pic-none', role: 'PIC', username: 'pic_none', allowedAreas: [] } } as any;

    await expect(controller.generate('r-lamp', req)).rejects.toThrow(ForbiddenException);
    expect(workflowCalled).toBe(false);
  });

  it('case-insensitive: PIC with ["lampung"] can generate a LAMPUNG report', async () => {
    const prisma = fakePrismaForReports([LAMPUNG_REPORT]);
    let workflowCalled = false;
    const workflowStub = {
      generateReport: async () => { workflowCalled = true; return { reportId: 'r-lamp', status: 'GENERATED', reused: false, reportFile: null, sourceHash: 'h', generatedHash: null, validation: {}, reportVersion: 1 } as any; },
      validateReport: async () => ({ passed: true } as any),
    } as unknown as ReportWorkflowService;
    const controller = new ReportWorkflowController(workflowStub, prisma);
    const req = { user: { userId: 'u-pic-lamp', role: 'PIC', username: 'pic_lampung', allowedAreas: ['lampung'] } } as any;

    const res = await controller.generate('r-lamp', req);
    expect(workflowCalled).toBe(true);
    expect(res.status).toBe('GENERATED');
  });

  it('legacy generate-docx route denies PIC(LAMPUNG) for a MEDAN report → 403', async () => {
    const { ReportGeneratorController } = require('../src/report-generator/report-generator.controller');
    const prisma = fakePrismaForReports([MEDAN_REPORT]);
    let workflowCalled = false;
    const workflowStub = {
      generateReport: async () => { workflowCalled = true; return { outPath: '/abs/secret.docx', reportId: 'r-med', status: 'GENERATED' } as any; },
      validateReport: async () => ({ passed: true } as any),
    };
    const controller = new ReportGeneratorController(workflowStub, prisma);
    const req = { user: picLampung() } as any;

    await expect(controller.generate('r-med', req)).rejects.toThrow(ForbiddenException);
    expect(workflowCalled).toBe(false);
  });
});

describe('Cross-area authorization — report snapshot', () => {
  it('PIC(LAMPUNG) cannot snapshot a MEDAN report → 403, no write transaction', async () => {
    const prisma = fakePrismaForReports([MEDAN_REPORT]);
    const controller = new ReportsController(new ReportsService(prisma));
    const req = { user: picLampung() } as any;

    await expect(controller.snapshot('r-med', req)).rejects.toThrow('No access to this report');
    // The snapshot transaction must never have run.
    expect(prisma._transactionCalls()).toBe(0);
  });

  it('PIC with no assigned areas cannot snapshot a LAMPUNG report → 403, no write transaction', async () => {
    const prisma = fakePrismaForReports([LAMPUNG_REPORT]);
    const controller = new ReportsController(new ReportsService(prisma));
    const req = { user: { userId: 'u-pic-none', role: 'PIC', username: 'pic_none', allowedAreas: [] } } as any;

    await expect(controller.snapshot('r-lamp', req)).rejects.toThrow('No access to this report');
    expect(prisma._transactionCalls()).toBe(0);
  });

  it('VIEWER cannot snapshot even an assigned-area report → 403, no write transaction', async () => {
    const prisma = fakePrismaForReports([LAMPUNG_REPORT]);
    const controller = new ReportsController(new ReportsService(prisma));
    const req = { user: { userId: 'u-viewer', role: 'VIEWER', username: 'viewer', allowedAreas: ['LAMPUNG'] } } as any;

    await expect(controller.snapshot('r-lamp', req)).rejects.toThrow('No access to this report');
    expect(prisma._transactionCalls()).toBe(0);
  });

  it('ADMIN can snapshot a MEDAN report (cross-area preserved, transaction runs)', async () => {
    const prisma = fakePrismaForReports([MEDAN_REPORT]);
    const controller = new ReportsController(new ReportsService(prisma));
    const req = { user: adminUser() } as any;

    const res = await controller.snapshot('r-med', req);
    expect(Array.isArray(res)).toBe(true);
    expect(prisma._transactionCalls()).toBe(1);
  });

  it('PIC(LAMPUNG) can snapshot a LAMPUNG report (assigned area preserved, transaction runs)', async () => {
    const prisma = fakePrismaForReports([LAMPUNG_REPORT]);
    const controller = new ReportsController(new ReportsService(prisma));
    const req = { user: picLampung() } as any;

    const res = await controller.snapshot('r-lamp', req);
    expect(Array.isArray(res)).toBe(true);
    expect(prisma._transactionCalls()).toBe(1);
  });

  it('case-insensitive: PIC with ["medan"] can snapshot a MEDAN report', async () => {
    const prisma = fakePrismaForReports([MEDAN_REPORT]);
    const controller = new ReportsController(new ReportsService(prisma));
    const req = { user: { userId: 'u-pic-med', role: 'PIC', username: 'pic_medan', allowedAreas: ['medan'] } } as any;

    const res = await controller.snapshot('r-med', req);
    expect(Array.isArray(res)).toBe(true);
    expect(prisma._transactionCalls()).toBe(1);
  });

  it('service layer rejects VIEWER snapshot even with matching area', async () => {
    const prisma = fakePrismaForReports([LAMPUNG_REPORT]);
    const svc = new ReportsService(prisma);
    await expect(svc.snapshotReport('r-lamp', { role: 'VIEWER', allowedAreas: ['LAMPUNG'] }))
      .rejects.toThrow('No access to this report');
    expect(prisma._transactionCalls()).toBe(0);
  });

  it('service layer rejects snapshot when report.area is null (deny by default)', async () => {
    const nullAreaReport = { ...LAMPUNG_REPORT, id: 'r-null', area: null };
    const prisma = fakePrismaForReports([nullAreaReport]);
    const controller = new ReportsController(new ReportsService(prisma));
    const req = { user: picLampung() } as any;

    await expect(controller.snapshot('r-null', req)).rejects.toThrow('No access to this report');
    expect(prisma._transactionCalls()).toBe(0);
  });

  it('snapshotReportInternal remains available for trusted internal callers', async () => {
    const prisma = fakePrismaForReports([LAMPUNG_REPORT]);
    const svc = new ReportsService(prisma);
    const res = await svc.snapshotReportInternal('r-lamp');
    expect(Array.isArray(res)).toBe(true);
    expect(prisma._transactionCalls()).toBe(1);
  });
});

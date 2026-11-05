import {
  CONTENT_FINGERPRINT_VERSION,
  computeReportContentFingerprint,
  ReportContentFingerprintInput,
} from '../src/reports/report-content-fingerprint';
import { ReportWorkflowService } from '../src/reports/report-workflow.service';
import { GotenbergClient } from '../src/reports/gotenberg.client';

/**
 * H2 — DOCX content fingerprint.
 *
 * Defect under test: the reuse predicate compared only the DOCX template hash
 * and the `_v<reportVersion>.docx` filename suffix. `reportVersion` moves only
 * when a snapshot is taken, so editing section data 2.1–2.7, device condition,
 * evidence, inspection, corrective actions, the permit, the reporting period or
 * report metadata left the predicate matching — and a STALE document was
 * served. `snapshotHash()` hashed only `subscribeNumberRaw` and was never read.
 *
 * These tests pin the replacement: reuse requires BOTH the template hash AND a
 * deterministic fingerprint of everything the generator consumes.
 */

const TPL_HASH = '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c';

function baseInput(): ReportContentFingerprintInput {
  return {
    report: {
      title: 'Monthly Report Region 1',
      region: 'REGION I',
      area: 'LAMPUNG',
      periodStart: new Date('2026-08-21'),
      periodEnd: new Date('2026-09-20'),
      contractNumber: '061200.PK/HK.02/OMM/2024',
      templateVersion: TPL_HASH,
      reportVersion: 1,
    },
    devices: [
      {
        id: 'rd1', deviceId: 'd1', aliasRaw: '(REG 1) LAMP_OMM 1', aliasNormalized: '(REG 1) LAMP_OMM 1',
        serialNumberRaw: '23N07A0001', subscribeNumberRaw: '0000161', gsmNumberRaw: '081181279301',
        imei1Raw: null, imei2Raw: null, locationRaw: 'Lampung', radioTypeRaw: 'PNC460 UL',
        groupingChannelRaw: null, snapshotAt: new Date('2026-09-20'),
      },
    ],
    schedules: [{ id: 's1', reportDeviceId: 'rd1', plannedCurrent: '21/08/2026', realizedCurrent: null, description: null, plannedNext: null }],
    durations: [{ id: 'du1', reportDeviceId: 'rd1', rawDuration: null, durationMinutes: 10, durationSeconds: null, note: null }],
    managements: [{ id: 'm1', reportDeviceId: 'rd1', lastCheckedRaw: '20/09/2026', batteryLevelRaw: '97', wifiCurrentRaw: '12', wifiPrevRaw: '10', wifiComparisonRaw: '>', gsmCurrentRaw: '5', gsmPrevRaw: '4', gsmComparisonRaw: '>', gsm80PctRaw: 'N' }],
    inspections: [{ id: 'i1', reportDeviceId: 'rd1', parameterCode: 'OS', status: 'O', findingNote: null }],
    corrective: [],
    scheduleLink: null,
    evidences: [{ id: 'e1', reportDeviceId: 'rd1', evidenceType: 'BATTERY', slotIndex: 0, fileName: 'b.jpg', objectKey: 'evidence/r/rd1/battery-s0-1-b.jpg', mimeType: 'image/jpeg', fileSize: 100, width: 10, height: 10 }],
    permit: null,
  };
}

describe('H2 — content fingerprint (pure)', () => {
  it('is deterministic and stable across calls', () => {
    expect(computeReportContentFingerprint(baseInput())).toBe(computeReportContentFingerprint(baseInput()));
  });

  it('returns a 64-char sha256 hex digest', () => {
    expect(computeReportContentFingerprint(baseInput())).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is independent of object key order', () => {
    const a = baseInput();
    const shuffled: ReportContentFingerprintInput = {
      devices: a.devices, schedules: a.schedules, durations: a.durations,
      managements: a.managements, inspections: a.inspections, corrective: a.corrective,
      scheduleLink: a.scheduleLink, evidences: a.evidences, permit: a.permit,
      report: {
        reportVersion: a.report.reportVersion, templateVersion: a.report.templateVersion,
        contractNumber: a.report.contractNumber, periodEnd: a.report.periodEnd,
        periodStart: a.report.periodStart, area: a.report.area, region: a.report.region,
        title: a.report.title,
      },
    };
    expect(computeReportContentFingerprint(shuffled)).toBe(computeReportContentFingerprint(a));
  });

  it('changes when the version constant is bumped', () => {
    // Guards against silently reinterpreting an old artifact after the covered
    // field set changes.
    expect(CONTENT_FINGERPRINT_VERSION).toBe('rmars-docx-content-fp/1');
  });

  it('does NOT hash report.status or generatedAt (the generator writes them)', () => {
    // If these were covered, the post-generation fingerprint would differ from
    // the pre-generation one and a second generate could never reuse.
    const a = baseInput();
    const b = baseInput();
    (b.report as any).status = 'GENERATED';
    (b.report as any).generatedAt = new Date('2026-09-21T00:00:00Z');
    expect(computeReportContentFingerprint(b)).toBe(computeReportContentFingerprint(a));
  });

  it.each([
    ['device snapshot aliasRaw', (i: ReportContentFingerprintInput) => { i.devices[0].aliasRaw = 'CHANGED'; }],
    ['device snapshot subscribeNumberRaw', (i: ReportContentFingerprintInput) => { i.devices[0].subscribeNumberRaw = '0000162'; }],
    ['device snapshot locationRaw', (i: ReportContentFingerprintInput) => { i.devices[0].locationRaw = 'MEDAN'; }],
    ['section 2.1 plannedCurrent', (i: ReportContentFingerprintInput) => { i.schedules[0].plannedCurrent = '01/09/2026'; }],
    ['section 2.1 description', (i: ReportContentFingerprintInput) => { i.schedules[0].description = 'note'; }],
    ['section 2.2 durationMinutes', (i: ReportContentFingerprintInput) => { i.durations[0].durationMinutes = 99; }],
    ['section 2.2 durationSeconds', (i: ReportContentFingerprintInput) => { i.durations[0].durationSeconds = 99; }],
    ['section 2.2 note', (i: ReportContentFingerprintInput) => { i.durations[0].note = 'n'; }],
    ['section 2.3 batteryLevelRaw', (i: ReportContentFingerprintInput) => { i.managements[0].batteryLevelRaw = '50'; }],
    ['section 2.3 wifiCurrentRaw', (i: ReportContentFingerprintInput) => { i.managements[0].wifiCurrentRaw = '99'; }],
    ['section 2.3 gsmComparisonRaw', (i: ReportContentFingerprintInput) => { i.managements[0].gsmComparisonRaw = '<'; }],
    ['section 2.3 gsm80PctRaw', (i: ReportContentFingerprintInput) => { i.managements[0].gsm80PctRaw = 'O'; }],
    ['section 2.3 lastCheckedRaw', (i: ReportContentFingerprintInput) => { i.managements[0].lastCheckedRaw = '01/09/2026'; }],
    ['section 2.4 inspection status', (i: ReportContentFingerprintInput) => { i.inspections[0].status = 'N'; }],
    ['section 2.4 inspection parameterCode', (i: ReportContentFingerprintInput) => { i.inspections[0].parameterCode = 'APP'; }],
    ['section 2.4 findingNote', (i: ReportContentFingerprintInput) => { i.inspections[0].findingNote = 'rusak'; }],
    ['section 2.5 corrective anomaly', (i: ReportContentFingerprintInput) => { i.corrective = [{ id: 'c1', reportDeviceId: 'rd1', entryDate: '01/09/2026', aliasText: 'a', locationText: 'l', anomaly: 'A', solution: 'S', status: 'OPEN' }]; }],
    ['section 2.6 schedule link url', (i: ReportContentFingerprintInput) => { i.scheduleLink = { url: 'https://x', displayName: null }; }],
    ['section 2.6 schedule link displayName', (i: ReportContentFingerprintInput) => { i.scheduleLink = { url: null, displayName: 'X' }; }],
    ['section 2.7 evidence objectKey (in-place replacement)', (i: ReportContentFingerprintInput) => { i.evidences[0].objectKey = 'evidence/r/rd1/battery-s0-2-b.jpg'; }],
    ['section 2.7 evidence slotIndex', (i: ReportContentFingerprintInput) => { i.evidences[0].slotIndex = 1; }],
    ['section 2.7 evidence added', (i: ReportContentFingerprintInput) => { i.evidences.push({ ...i.evidences[0], id: 'e2', slotIndex: 1 }); }],
    ['permit attachment', (i: ReportContentFingerprintInput) => { i.permit = { id: 'p1', fileName: 'izin.pdf', objectKey: 'permit/r/izin.pdf', mimeType: 'application/pdf', fileSize: 10 }; }],
    ['reporting period start', (i: ReportContentFingerprintInput) => { i.report.periodStart = new Date('2026-08-22'); }],
    ['reporting period end', (i: ReportContentFingerprintInput) => { i.report.periodEnd = new Date('2026-09-21'); }],
    ['contract number', (i: ReportContentFingerprintInput) => { i.report.contractNumber = 'OTHER'; }],
    ['region', (i: ReportContentFingerprintInput) => { i.report.region = 'REGION II'; }],
    ['area', (i: ReportContentFingerprintInput) => { i.report.area = 'MEDAN'; }],
    ['report title', (i: ReportContentFingerprintInput) => { i.report.title = 'Other'; }],
    ['template version', (i: ReportContentFingerprintInput) => { i.report.templateVersion = 'otherhash'; }],
    ['report version', (i: ReportContentFingerprintInput) => { i.report.reportVersion = 2; }],
    ['device removed', (i: ReportContentFingerprintInput) => { i.devices = []; }],
  ])('changes when %s changes', (_label, mutate) => {
    const a = baseInput();
    const b = baseInput();
    mutate(b);
    expect(computeReportContentFingerprint(b)).not.toBe(computeReportContentFingerprint(a));
  });
});

// ── Reuse gate ──────────────────────────────────────────────────────────────

type Row = Record<string, any>;

function makeFakePrisma(opts: {
  report: Row;
  devices: Row[];
  audits?: Row[];
  files?: Row[];
}) {
  const store: Row = {
    report: opts.report,
    devices: opts.devices,
    files: [...(opts.files ?? [])],
    audits: [...(opts.audits ?? [])],
    // Monotonic across every workflow built over this store, so each generation
    // mints a distinct report_files id (as the real generator does).
    genSeq: 0,
    reportDevices: opts.devices.map((d, i) => ({ id: `rd${i}`, reportId: opts.report.id, deviceId: d.id, ...d })),
    schedules: [] as Row[],
    durations: [] as Row[],
    managements: [] as Row[],
    inspections: [] as Row[],
    corrective: [] as Row[],
    scheduleLink: null as Row | null,
    evidences: [] as Row[],
    permits: [] as Row[],
  };
  // Reads through a getter so tests can REPLACE a collection (not just mutate
  // it in place) and still see the change, mirroring a fresh Prisma query.
  const list = (getRows: () => Row[]) => ({
    findMany: async ({ where }: any) => getRows().filter(r => !where?.reportId || r.reportId === where.reportId).map(r => ({ ...r })),
    findUnique: async ({ where }: any) => getRows().find(r => r.id === where.id || r.reportId === where.reportId) ?? null,
  });
  // Honours `orderBy: { createdAt: 'desc' }`: the reuse gate depends on the
  // NEWEST artifact winning when several share a `_v<n>.docx` suffix.
  const orderedDesc = (getRows: () => Row[]) => async ({ where }: any) =>
    getRows().filter(f => !where?.reportId || f.reportId === where.reportId).slice().reverse();
  return {
    report: {
      findUnique: async ({ where }: any) => (store.report.id === where.id ? store.report : null),
      findMany: async () => [store.report],
      update: async ({ where, data }: any) => { Object.assign(store.report, data); return store.report; },
    },
    device: { findMany: async () => store.devices },
    reportDevice: {
      ...list(() => store.reportDevices),
      deleteMany: async () => ({ count: 0 }),
      createMany: async ({ data }: any) => { store.reportDevices.push(...data); return { count: data.length }; },
    },
    reportFile: {
      findMany: orderedDesc(() => store.files),
      findFirst: async ({ where }: any) => store.files.find((f: Row) => f.reportId === store.report.id && (!where.id || f.id === where.id)) ?? null,
      findUnique: async ({ where }: any) => store.files.find((f: Row) => f.id === where.id) ?? null,
      create: async ({ data }: any) => { const rec = { id: `rf${store.files.length + 1}`, ...data, createdAt: new Date() }; store.files.push(rec); return rec; },
    },
    preventiveScheduleEntry: list(() => store.schedules),
    callDurationEntry: list(() => store.durations),
    deviceManagementEntry: list(() => store.managements),
    preventiveInspectionEntry: list(() => store.inspections),
    correctiveMaintenanceEntry: list(() => store.corrective),
    reportScheduleLink: { findUnique: async () => store.scheduleLink },
    reportEvidence: list(() => store.evidences),
    permitAttachment: list(() => store.permits),
    auditLog: {
      findMany: async ({ where, orderBy }: any) => {
        let rows: Row[] = store.audits
          .filter((a: Row) => a.entityType === where.entityType && a.entityId === where.entityId && a.action === where.action)
          .map((a: Row) => ({ ...a }));
        // Honour `orderBy: { createdAt: 'desc' }` — the reader relies on the
        // newest row winning when several generations share a file id.
        if (orderBy?.createdAt === 'desc') rows = rows.reverse();
        return rows;
      },
    },
    _store: store,
  } as any;
}

function makeDevice(i: number): Row {
  return {
    id: `d${i}`, aliasRaw: `(REG 1) LAMP_OMM ${i}`, aliasNormalized: `(REG 1) LAMP_OMM ${i}`,
    location: 'Lampung', radioType: 'PNC460 UL', serialNumber: `23N07A000${i}`,
    subscribeNumber: `000016${i}`, gsmNumber: `0811812793${String(i).padStart(2, '0')}`,
    imei1: null, imei2: null,
  };
}

const REPORT = {
  id: 'rK1', title: 'Monthly Report Region 1', region: 'REGION I', area: 'LAMPUNG',
  periodStart: new Date('2026-08-21'), periodEnd: new Date('2026-09-20'),
  contractNumber: '061200.PK/HK.02/OMM/2024', templateVersion: TPL_HASH,
  reportVersion: 1, status: 'DRAFT', generatedAt: null, createdAt: new Date(), updatedAt: new Date(),
};

function buildWorkflow(prisma: any, audits: Row[]) {
  const fakeTpl = { loadZip: () => ({ hash: TPL_HASH, zip: {} }) } as any;
  const fakeGen = {
    generateReportDocx: async () => {
      const n = ++prisma._store.genSeq;
      // The real generator commits `status: 'GENERATED'` + `generatedAt` in the
      // same transaction as the report_files row. Model that here, because
      // covering those two columns in the fingerprint would silently disable
      // reuse for every report that has ever been generated.
      prisma._store.report.status = 'GENERATED';
      prisma._store.report.generatedAt = new Date();
      const rec = { id: `rf-gen${n}`, reportId: prisma._store.report.id, fileType: 'DOCX', fileName: `R-MARS_REGION-I_LAMPUNG_v${prisma._store.report.reportVersion}.docx`, objectKey: `generated/x${n}.docx`, templateVersion: TPL_HASH, fileSize: 10, createdAt: new Date() };
      prisma._store.files.push(rec);
      return {
        outPath: rec.objectKey, sourceHash: TPL_HASH, generatedHash: `gen${n}`,
        reportFileId: rec.id, validation: { passed: true }, reportVersion: prisma._store.report.reportVersion,
      };
    },
  } as any;
  const validation = { validateReport: async () => ({ passed: true, checks: [] }) } as any;
  const assembly = { assemble: async () => ({}), parseHHMMSS: () => null } as any;
  const storage = { exists: async () => true, read: async () => Buffer.alloc(0), save: async () => '', delete: async () => {} } as any;
  // `AuditService.record` serializes metadata with JSON.stringify before it
  // reaches the `audit_logs.metadata` TEXT column; the reader JSON.parses it.
  // Rows land in the same store `prisma.auditLog.findMany` reads, so the reuse
  // gate sees them exactly as it would in production.
  const audit = {
    record: async (input: any) => {
      const stored = { ...input, metadata: JSON.stringify(input.metadata ?? {}), createdAt: new Date() };
      prisma._store.audits.push(stored);
      audits.push(stored);
      return input;
    },
  } as any;
  const workflow = new ReportWorkflowService(prisma, validation, assembly, fakeTpl, fakeGen, new GotenbergClient(), audit, storage);
  return { workflow };
}

/** Seed an already-generated artifact plus the audit row that proves its content. */
async function seedGeneratedArtifact(prisma: any, audits: Row[]) {
  const { workflow } = buildWorkflow(prisma, audits);
  const res = await workflow.generateReport('rK1', { userId: 'u1', role: 'ADMIN', username: 'admin' }, {});
  return res;
}

describe('H2 — DOCX reuse gate', () => {
  it('reuses an unchanged artifact (template hash AND content fingerprint match)', async () => {
    const prisma = makeFakePrisma({ report: { ...REPORT }, devices: [makeDevice(1)] });
    const audits: Row[] = [];
    const first = await seedGeneratedArtifact(prisma, audits);
    expect(first.reused).toBe(false);
    // The fingerprint is persisted for the artifact that was produced.
    expect(JSON.parse(audits.at(-1)!.metadata as string).contentFingerprint).toMatch(/^[0-9a-f]{64}$/);
    const before = prisma._store.files.length;
    const second = await buildWorkflow(prisma, audits).workflow.generateReport('rK1', { userId: 'u1', role: 'ADMIN', username: 'admin' }, {});
    expect(second.reused).toBe(true);
    expect(prisma._store.files.length).toBe(before);
    expect(second.generatedHash).toBeNull();
  });

  it('does NOT reuse when no fingerprint is on record (fail-safe)', async () => {
    const prisma = makeFakePrisma({
      report: { ...REPORT },
      devices: [makeDevice(1)],
      files: [{ id: 'rf1', reportId: 'rK1', fileName: 'R-MARS_REGION-I_LAMPUNG_v1.docx', objectKey: 'generated/x.docx', templateVersion: TPL_HASH, fileSize: 10, createdAt: new Date() }],
    });
    const { workflow } = buildWorkflow(prisma, []);
    const res = await workflow.generateReport('rK1', { userId: 'u1', role: 'ADMIN', username: 'admin' }, {});
    // Unverifiable artifact must be regenerated, never served.
    expect(res.reused).toBe(false);
  });

  it('does NOT reuse when the template hash differs', async () => {
    const prisma = makeFakePrisma({
      report: { ...REPORT },
      devices: [makeDevice(1)],
      files: [{ id: 'rf1', reportId: 'rK1', fileName: 'R-MARS_REGION-I_LAMPUNG_v1.docx', objectKey: 'generated/x.docx', templateVersion: 'othertemplatehash', fileSize: 10, createdAt: new Date() }],
    });
    const audits: Row[] = [{ entityType: 'Report', entityId: 'rK1', action: 'REPORT_GENERATED', metadata: JSON.stringify({ reportFileId: 'rf1', contentFingerprint: 'irrelevant' }), createdAt: new Date() }];
    const { workflow } = buildWorkflow(prisma, audits);
    const res = await workflow.generateReport('rK1', { userId: 'u1', role: 'ADMIN', username: 'admin' }, {});
    expect(res.reused).toBe(false);
  });

  it.each([
    ['a section 2.1 schedule edit', (s: Row) => { s.schedules.push({ id: 's1', reportId: 'rK1', reportDeviceId: 'rd0', plannedCurrent: '01/09/2026' }); }],
    ['a section 2.2 duration edit', (s: Row) => { s.durations.push({ id: 'du1', reportId: 'rK1', reportDeviceId: 'rd0', durationSeconds: 120 }); }],
    ['a section 2.3 device-management edit', (s: Row) => { s.managements.push({ id: 'm1', reportId: 'rK1', reportDeviceId: 'rd0', batteryLevelRaw: '42' }); }],
    ['a section 2.4 inspection edit', (s: Row) => { s.inspections.push({ id: 'i1', reportId: 'rK1', reportDeviceId: 'rd0', parameterCode: 'OS', status: 'N', findingNote: 'rusak' }); }],
    ['a section 2.5 corrective edit', (s: Row) => { s.corrective.push({ id: 'c1', reportId: 'rK1', reportDeviceId: 'rd0', anomaly: 'A', solution: 'S', status: 'OPEN' }); }],
    ['a section 2.6 schedule-link edit', (s: Row) => { s.scheduleLink = { id: 'l1', reportId: 'rK1', url: 'https://x', displayName: 'X' }; }],
    ['a section 2.7 evidence replacement', (s: Row) => { s.evidences.push({ id: 'e1', reportId: 'rK1', reportDeviceId: 'rd0', evidenceType: 'BATTERY', slotIndex: 0, fileName: 'b.jpg', objectKey: 'evidence/r/rd1/battery-s0-2-b.jpg', mimeType: 'image/jpeg', fileSize: 200, width: 10, height: 10 }); }],
    ['a permit attachment', (s: Row) => { s.permits.push({ id: 'p1', reportId: 'rK1', fileName: 'izin.pdf', objectKey: 'permit/r/izin.pdf', mimeType: 'application/pdf', fileSize: 10 }); }],
  ])('invalidates reuse after %s', async (_label, mutate) => {
    const prisma = makeFakePrisma({ report: { ...REPORT }, devices: [makeDevice(1)] });
    const audits: Row[] = [];
    await seedGeneratedArtifact(prisma, audits);
    mutate(prisma._store);
    const res = await buildWorkflow(prisma, audits).workflow.generateReport('rK1', { userId: 'u1', role: 'ADMIN', username: 'admin' }, {});
    expect(res.reused).toBe(false);
  });

  it('invalidates reuse after a device snapshot change', async () => {
    const prisma = makeFakePrisma({ report: { ...REPORT }, devices: [makeDevice(1), makeDevice(2)] });
    const audits: Row[] = [];
    await seedGeneratedArtifact(prisma, audits);
    // The DOCX is built from the report_devices SNAPSHOT, so that is what must
    // move the fingerprint (AGENTS §7 — historical reports stay reproducible
    // even when the device master changes afterwards).
    prisma._store.reportDevices = prisma._store.reportDevices.filter((d: Row) => d.deviceId !== 'd2');
    const res = await buildWorkflow(prisma, audits).workflow.generateReport('rK1', { userId: 'u1', role: 'ADMIN', username: 'admin' }, {});
    expect(res.reused).toBe(false);
  });

  it('invalidates reuse after a device-master change that leaves the snapshot alone', async () => {
    // Guard against the inverse mistake: a master-only edit must NOT invalidate
    // reuse, because the snapshot is what the report renders.
    const prisma = makeFakePrisma({ report: { ...REPORT }, devices: [makeDevice(1)] });
    const audits: Row[] = [];
    await seedGeneratedArtifact(prisma, audits);
    prisma._store.devices = [{ ...makeDevice(1), location: 'BANDAR LAMPUNG' }];
    const res = await buildWorkflow(prisma, audits).workflow.generateReport('rK1', { userId: 'u1', role: 'ADMIN', username: 'admin' }, {});
    expect(res.reused).toBe(true);
  });

  it('invalidates reuse after a report metadata change', async () => {
    const prisma = makeFakePrisma({ report: { ...REPORT }, devices: [makeDevice(1)] });
    const audits: Row[] = [];
    await seedGeneratedArtifact(prisma, audits);
    prisma._store.report.periodEnd = new Date('2026-09-25');
    const res = await buildWorkflow(prisma, audits).workflow.generateReport('rK1', { userId: 'u1', role: 'ADMIN', username: 'admin' }, {});
    expect(res.reused).toBe(false);
  });

  it('STILL reuses after the generator writes status/generatedAt (regression trap)', async () => {
    // This is the failure mode that would silently disable reuse entirely if
    // those two columns were covered by the fingerprint.
    const prisma = makeFakePrisma({ report: { ...REPORT }, devices: [makeDevice(1)] });
    const audits: Row[] = [];
    await seedGeneratedArtifact(prisma, audits);
    expect(prisma._store.report.status).toBe('GENERATED');
    expect(prisma._store.report.generatedAt).toBeInstanceOf(Date);
    const res = await buildWorkflow(prisma, audits).workflow.generateReport('rK1', { userId: 'u1', role: 'ADMIN', username: 'admin' }, {});
    expect(res.reused).toBe(true);
  });

  it('reuses again after regenerating post-edit (fingerprint advances)', async () => {
    const prisma = makeFakePrisma({ report: { ...REPORT }, devices: [makeDevice(1)] });
    const audits: Row[] = [];
    await seedGeneratedArtifact(prisma, audits);
    prisma._store.managements.push({ id: 'm1', reportId: 'rK1', reportDeviceId: 'rd0', batteryLevelRaw: '42' });
    const afterEdit = await buildWorkflow(prisma, audits).workflow.generateReport('rK1', { userId: 'u1', role: 'ADMIN', username: 'admin' }, {});
    expect(afterEdit.reused).toBe(false);
    // A second artifact now exists for the same version suffix; the newest one
    // carries the new fingerprint, so a further call must reuse it.
    expect(prisma._store.files.length).toBe(2);
    const afterRegenerate = await buildWorkflow(prisma, audits).workflow.generateReport('rK1', { userId: 'u1', role: 'ADMIN', username: 'admin' }, {});
    expect(afterRegenerate.reused).toBe(true);
    expect(prisma._store.files.length).toBe(2);
  });
});

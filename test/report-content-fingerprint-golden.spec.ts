import { Prisma } from '@prisma/client';
import {
  CONTENT_FINGERPRINT_VERSION,
  computeReportContentFingerprint,
  ReportContentFingerprintInput,
} from '../src/reports/report-content-fingerprint';

/**
 * H2 — independent golden / determinism / schema-parity guard for the report
 * content fingerprint.
 *
 * `report-content-fingerprint.spec.ts` pins the behaviour from the outside
 * (mutate one field, expect the digest to move). This file pins it from the
 * inside, in three ways that the other spec cannot:
 *
 *  1. A GOLDEN digest. Any change to the covered field set, the projection, or
 *     the canonical serialization moves the hash and fails here — including
 *     changes that look harmless, such as sorting a collection.
 *  2. SCHEMA PARITY. Every field name the fingerprint declares must be a real
 *     column on the matching Prisma model (a typo or a rename fails loudly
 *     instead of silently dropping a field), and every column of every model
 *     the pipeline reads must be either covered or listed in an explicitly
 *     justified allowlist below.
 *  3. DETERMINISM PROPERTIES that are easy to break by "improving" the
 *     normalizer: `undefined` ≡ `null`, `-0` ≡ `0`, and — critically — array
 *     order is SIGNIFICANT, because device order drives DOCX table row order.
 *
 * Nothing here replaces the behavioural specs; it complements them.
 */

const TPL_HASH = '8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c';

/**
 * The frozen reference input. Its digest is asserted below, so this object must
 * not be edited casually — see GOLDEN_DIGEST.
 */
function referenceInput(): ReportContentFingerprintInput {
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
      {
        id: 'rd2', deviceId: 'd2', aliasRaw: '(REG 1) LAMP_OMM 2', aliasNormalized: '(REG 1) LAMP_OMM 2',
        serialNumberRaw: '23N07A0002', subscribeNumberRaw: '0000162', gsmNumberRaw: '081181279302',
        imei1Raw: null, imei2Raw: null, locationRaw: 'Lampung', radioTypeRaw: 'PNC460 UL',
        groupingChannelRaw: null, snapshotAt: new Date('2026-09-20'),
      },
    ],
    schedules: [
      { id: 's1', reportDeviceId: 'rd1', plannedCurrent: '21/08/2026', realizedCurrent: null, description: null, plannedNext: null },
      { id: 's2', reportDeviceId: 'rd2', plannedCurrent: '21/08/2026', realizedCurrent: '22/08/2026', description: 'OK', plannedNext: '21/09/2026' },
    ],
    durations: [
      { id: 'du1', reportDeviceId: 'rd1', rawDuration: null, durationMinutes: 10, durationSeconds: null, note: null },
      { id: 'du2', reportDeviceId: 'rd2', rawDuration: '00:12:00', durationMinutes: null, durationSeconds: 720, note: null },
    ],
    managements: [
      { id: 'm1', reportDeviceId: 'rd1', lastCheckedRaw: '20/09/2026', batteryLevelRaw: '97', wifiCurrentRaw: '12', wifiPrevRaw: '10', wifiComparisonRaw: '>', gsmCurrentRaw: '5', gsmPrevRaw: '4', gsmComparisonRaw: '>', gsm80PctRaw: 'N' },
      { id: 'm2', reportDeviceId: 'rd2', lastCheckedRaw: '20/09/2026', batteryLevelRaw: '80', wifiCurrentRaw: null, wifiPrevRaw: null, wifiComparisonRaw: null, gsmCurrentRaw: null, gsmPrevRaw: null, gsmComparisonRaw: null, gsm80PctRaw: null },
    ],
    inspections: [
      { id: 'i1', reportDeviceId: 'rd1', parameterCode: 'OS', status: 'O', findingNote: null },
      { id: 'i2', reportDeviceId: 'rd1', parameterCode: 'CAMERA', status: 'N', findingNote: 'lensa pecah' },
    ],
    corrective: [
      { id: 'c1', reportDeviceId: 'rd2', entryDate: '02/09/2026', aliasText: '(REG 1) LAMP_OMM 2', locationText: 'Lampung', anomaly: 'mati total', solution: 'ganti PSU', status: 'OPEN' },
    ],
    scheduleLink: { url: 'https://example.invalid/schedule', displayName: 'Jadwal SharePoint' },
    evidences: [
      { id: 'e1', reportDeviceId: 'rd1', evidenceType: 'BATTERY', slotIndex: 0, fileName: 'b.jpg', objectKey: 'evidence/r/rd1/battery-s0-1-b.jpg', mimeType: 'image/jpeg', fileSize: 100, width: 10, height: 10 },
      { id: 'e2', reportDeviceId: 'rd1', evidenceType: 'BATTERY', slotIndex: 1, fileName: 'b2.jpg', objectKey: 'evidence/r/rd1/battery-s1-2-b.jpg', mimeType: 'image/jpeg', fileSize: 120, width: 10, height: 10 },
      { id: 'e3', reportDeviceId: 'rd2', evidenceType: 'GSM', slotIndex: 0, fileName: 'g.png', objectKey: 'evidence/r/rd2/gsm-s0-3-g.png', mimeType: 'image/png', fileSize: 90, width: 8, height: 8 },
    ],
    permit: { id: 'p1', fileName: 'izin.pdf', objectKey: 'permit/r/izin.pdf', mimeType: 'application/pdf', fileSize: 20480 },
  };
}

/**
 * Frozen digest for `referenceInput()` under
 * `CONTENT_FINGERPRINT_VERSION = 'rmars-docx-content-fp/1'`.
 *
 * Recompute ONLY by bumping CONTENT_FINGERPRINT_VERSION, which is the module's
 * documented mechanism for invalidating artifacts produced under an older
 * covered-field set. Editing this constant to make a test pass silently
 * reinterprets every stored artifact.
 *
 * Timezone-independent: `referenceInput()` builds every Date from a date-only
 * ISO string, which the ECMAScript spec defines as UTC midnight, so the digest
 * is identical on any host regardless of `TZ`.
 */
const GOLDEN_DIGEST = '863d33d2e39b5345d44521e45c681ad75d2d9acd3dee444c421b93d8fa17b930';

/** `Prisma.dmmf` is available at runtime from the generated client. */
type DmmfModel = {
  name: string;
  fields: { name: string; kind: string }[];
};

function dmmfModels(): DmmfModel[] {
  const datamodel = (Prisma as unknown as { dmmf: { datamodel: { models: DmmfModel[] } } }).dmmf.datamodel;
  return datamodel.models;
}

/** Scalar + enum columns, i.e. everything that can hold a fingerprinted value. */
function columnsOf(model: string): string[] {
  const m = dmmfModels().find((x) => x.name === model);
  if (!m) throw new Error(`model ${model} not found in Prisma.dmmf.datamodel`);
  return m.fields.filter((f) => f.kind === 'scalar' || f.kind === 'enum').map((f) => f.name);
}

/** fingerprint collection key → Prisma model whose rows it projects. */
const COLLECTION_TO_MODEL: Record<string, string> = {
  devices: 'ReportDevice',
  schedules: 'PreventiveScheduleEntry',
  durations: 'CallDurationEntry',
  managements: 'DeviceManagementEntry',
  inspections: 'PreventiveInspectionEntry',
  corrective: 'CorrectiveMaintenanceEntry',
  evidences: 'ReportEvidence',
};

/**
 * Columns deliberately NOT covered by the fingerprint, each with a reason.
 *
 * Adding an entry here is a security-relevant decision: the fingerprint is the
 * only thing standing between a stale DOCX and the user. `reportId` is a
 * per-report constant, `createdAt`/`updatedAt` are write timestamps and
 * `uploadedBy` is an audit field — none is rendered into the document
 * (`ReportAssemblyService.assemble()` / the section services).
 *
 * `ReportDevice.conditionSnapshot` and `ReportDevice.maintenanceNotesSnapshot`
 * are covered by the same argument: `assemble()` does not render them today.
 * They are the ONLY entries whose justification depends on the current shape of
 * `assemble()`, so if any section ever starts rendering them, remove them from
 * this list and add them to the fingerprint.
 */
const NOT_FINGERPRINTED: Record<string, string[]> = {
  ReportDevice: ['reportId', 'conditionSnapshot', 'maintenanceNotesSnapshot', 'createdAt'],
  PreventiveScheduleEntry: ['reportId', 'createdAt', 'updatedAt'],
  CallDurationEntry: ['reportId', 'createdAt', 'updatedAt'],
  DeviceManagementEntry: ['reportId', 'createdAt', 'updatedAt'],
  PreventiveInspectionEntry: ['reportId', 'createdAt', 'updatedAt'],
  CorrectiveMaintenanceEntry: ['reportId', 'createdAt', 'updatedAt'],
  ReportEvidence: ['reportId', 'uploadedBy', 'createdAt'],
  PermitAttachment: ['reportId', 'uploadedBy', 'createdAt'],
  // `assemble()` renders only `url` and `displayName` from the link row.
  ReportScheduleLink: ['id', 'reportId', 'createdAt', 'updatedAt'],
};

describe('H2 — fingerprint golden digest', () => {
  it('matches the frozen digest for the reference input', () => {
    expect(computeReportContentFingerprint(referenceInput())).toBe(GOLDEN_DIGEST);
  });

  it('pins the fingerprint version constant', () => {
    expect(CONTENT_FINGERPRINT_VERSION).toBe('rmars-docx-content-fp/1');
  });

  it('is a 64-character lowercase sha256 hex digest', () => {
    expect(computeReportContentFingerprint(referenceInput())).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is stable across repeated calls with structurally equal input', () => {
    const a = computeReportContentFingerprint(referenceInput());
    for (let i = 0; i < 5; i++) {
      expect(computeReportContentFingerprint(referenceInput())).toBe(a);
    }
  });

  it('does not depend on object key order at any depth', () => {
    const input = referenceInput();
    const deepReversed = <T>(value: T): T => {
      if (Array.isArray(value)) return value.map((v) => deepReversed(v)) as unknown as T;
      if (value && typeof value === 'object' && !(value instanceof Date)) {
        const out: Record<string, unknown> = {};
        for (const k of Object.keys(value as Record<string, unknown>).reverse()) {
          out[k] = deepReversed((value as Record<string, unknown>)[k]);
        }
        return out as unknown as T;
      }
      return value;
    };
    expect(computeReportContentFingerprint(deepReversed(input))).toBe(
      computeReportContentFingerprint(input),
    );
  });

  it('treats undefined and null identically (adding a field cannot vanish)', () => {
    // A caller that omits a field and a caller that passes null must agree;
    // otherwise the same report would hash differently depending on which code
    // path built the input, and reuse would silently stop working.
    const a = referenceInput();
    const b = referenceInput();
    const c = referenceInput();
    a.schedules[0].description = 'OK';
    b.schedules[0].description = undefined;
    c.schedules[0].description = null;
    expect(computeReportContentFingerprint(b)).toBe(computeReportContentFingerprint(c));
    expect(computeReportContentFingerprint(b)).not.toBe(computeReportContentFingerprint(a));
  });

  it('treats -0 and 0 identically', () => {
    const a = referenceInput();
    const b = referenceInput();
    a.durations[0].durationSeconds = 0;
    b.durations[0].durationSeconds = -0;
    expect(computeReportContentFingerprint(b)).toBe(computeReportContentFingerprint(a));
  });

  it('serializes Date via toISOString, so the digest is timezone-independent', () => {
    // Date-only ISO strings are UTC midnight by spec, so the same day expressed
    // as a date-only string and as an explicit-Z instant must hash identically.
    const a = referenceInput();
    const b = referenceInput();
    b.report.periodStart = new Date('2026-08-21T00:00:00.000Z');
    const aStart = a.report.periodStart as Date;
    const bStart = b.report.periodStart as Date;
    expect(bStart.toISOString()).toBe(aStart.toISOString());
    expect(computeReportContentFingerprint(b)).toBe(computeReportContentFingerprint(a));
  });
});

describe('H2 — fingerprint array order is significant', () => {
  // Device order drives DOCX table row order. If someone "hardens" the
  // fingerprint by sorting collections, the digest stops tracking the rendered
  // document and a reordered report could reuse the wrong artifact.
  it('changes when the device collection is reordered', () => {
    const a = referenceInput();
    const b = referenceInput();
    b.devices = [a.devices[1], a.devices[0]];
    expect(computeReportContentFingerprint(b)).not.toBe(computeReportContentFingerprint(a));
  });

  it('changes when evidence slot order is swapped', () => {
    const a = referenceInput();
    const b = referenceInput();
    const [first, second] = a.evidences;
    b.evidences = [second, first, a.evidences[2]];
    expect(computeReportContentFingerprint(b)).not.toBe(computeReportContentFingerprint(a));
  });

  it('changes when corrective row order is swapped', () => {
    const a = referenceInput();
    a.corrective = [
      { id: 'c1', reportDeviceId: 'rd1', entryDate: '02/09/2026', aliasText: 'A1', locationText: 'Lampung', anomaly: 'x', solution: 'y', status: 'OPEN' },
      { id: 'c2', reportDeviceId: 'rd1', entryDate: '03/09/2026', aliasText: 'A1', locationText: 'Lampung', anomaly: 'p', solution: 'q', status: 'CLOSED' },
    ];
    const b = referenceInput();
    b.corrective = [a.corrective[1], a.corrective[0]];
    expect(computeReportContentFingerprint(b)).not.toBe(computeReportContentFingerprint(a));
  });
});

describe('H2 — fingerprint schema parity', () => {
  // NOTE: this repo's `expect` does not accept a message as a second argument,
  // so every check below collects offenders into an array and asserts the array
  // is empty. The message is carried by the array contents.

  it('declares no field name that is not a real Prisma column', () => {
    const input = referenceInput();
    const unknown: string[] = [];
    for (const [key, model] of Object.entries(COLLECTION_TO_MODEL)) {
      const rows = (input as unknown as Record<string, unknown[]>)[key];
      const modelColumns = columnsOf(model);
      for (const row of rows) {
        for (const field of Object.keys(row as Record<string, unknown>)) {
          if (!modelColumns.includes(field)) unknown.push(`${key}/${model}.${field}`);
        }
      }
    }
    for (const field of Object.keys(input.permit!)) {
      if (!columnsOf('PermitAttachment').includes(field)) unknown.push(`permit/PermitAttachment.${field}`);
    }
    expect(unknown).toEqual([]);
  });

  it('projects exactly the expected report columns (status/generatedAt excluded)', () => {
    // The generator writes both columns inside its own commit transaction, so
    // covering them would disable reuse for every report ever generated.
    const input = referenceInput();
    const withExtras = referenceInput();
    (withExtras.report as unknown as Record<string, unknown>).status = 'GENERATED';
    (withExtras.report as unknown as Record<string, unknown>).generatedAt = new Date('2026-09-21');
    expect(computeReportContentFingerprint(withExtras)).toBe(
      computeReportContentFingerprint(input),
    );
    expect(Object.keys(input.report).sort()).toEqual([
      'area', 'contractNumber', 'periodEnd', 'periodStart', 'region', 'reportVersion', 'templateVersion', 'title',
    ]);
  });

  it('covers every column of every model the pipeline reads, or allowlists it', () => {
    const input = referenceInput();
    const unaccounted: string[] = [];
    const staleAllowlist: string[] = [];
    for (const [key, model] of Object.entries(COLLECTION_TO_MODEL)) {
      const rows = (input as unknown as Record<string, unknown[]>)[key];
      const covered = new Set<string>();
      for (const row of rows) {
        for (const f of Object.keys(row as Record<string, unknown>)) covered.add(f);
      }
      const allow = new Set(NOT_FINGERPRINTED[model] ?? []);
      for (const column of columnsOf(model)) {
        if (!covered.has(column) && !allow.has(column)) unaccounted.push(`${model}.${column}`);
      }
      // Nothing may be allowlisted that is actually covered (stale entry).
      for (const column of allow) {
        if (covered.has(column)) staleAllowlist.push(`${model}.${column}`);
      }
    }
    expect(unaccounted).toEqual([]);
    expect(staleAllowlist).toEqual([]);
  });

  it('allowlists only columns that really exist', () => {
    const bogus: string[] = [];
    for (const [model, allow] of Object.entries(NOT_FINGERPRINTED)) {
      const columns = columnsOf(model);
      for (const column of allow) {
        if (!columns.includes(column)) bogus.push(`${model}.${column}`);
      }
    }
    expect(bogus).toEqual([]);
  });

  it('keeps the permit fingerprint aligned with the permit model columns', () => {
    const input = referenceInput();
    const covered = Object.keys(input.permit!);
    const allow = new Set(NOT_FINGERPRINTED.PermitAttachment);
    const unaccounted = columnsOf('PermitAttachment').filter(
      (column) => !covered.includes(column) && !allow.has(column),
    );
    expect(unaccounted).toEqual([]);
  });

  it('does not allow a new section table to be added silently', () => {
    // If `assemble()` grows an eighth collection, this fails until the
    // fingerprint covers it. That is the intended friction.
    expect(Object.keys(COLLECTION_TO_MODEL).sort()).toEqual([
      'corrective', 'devices', 'durations', 'evidences', 'inspections', 'managements', 'schedules',
    ]);
  });
});

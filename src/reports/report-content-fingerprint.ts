import { createHash } from 'crypto';

/**
 * Deterministic content fingerprint for the DOCX report pipeline.
 *
 * The fingerprint answers one question: "would regenerating this report right
 * now produce the same bytes as the artifact we already have?" It therefore
 * covers every piece of data that `ReportAssemblyService.assemble()` reads and
 * that `ReportGeneratorService` turns into OOXML — and nothing else.
 *
 * Two deliberate exclusions, both required for correctness:
 *
 *  1. `report.status` and `report.generatedAt` are written BY the generator
 *     (`report-generator.service.ts` sets `status: 'GENERATED'`,
 *     `generatedAt: new Date()` inside its commit transaction). Hashing them
 *     would make the post-generation fingerprint differ from the
 *     pre-generation one, so a second generate call could never reuse the
 *     artifact it had just produced.
 *  2. Row timestamps (`createdAt` / `updatedAt`) and audit fields
 *     (`uploadedBy`) are not rendered into the document.
 *
 * Over-coverage is safe (it costs a regeneration); under-coverage is not (it
 * serves a stale report). When a new section or column is added to the
 * assembly, add it here too.
 */

/** Bump when the covered field set changes, so old artifacts stop matching. */
export const CONTENT_FINGERPRINT_VERSION = 'rmars-docx-content-fp/1';

type Scalar = string | number | boolean | null | undefined | Date;

export type FingerprintReport = {
  title?: Scalar;
  region?: Scalar;
  area?: Scalar;
  periodStart?: Scalar;
  periodEnd?: Scalar;
  contractNumber?: Scalar;
  templateVersion?: Scalar;
  reportVersion?: Scalar;
};

/** `report_devices` snapshot row — AGENTS §7, immutable once snapshotted. */
export type FingerprintDevice = {
  id: Scalar;
  deviceId: Scalar;
  aliasRaw: Scalar;
  aliasNormalized: Scalar;
  serialNumberRaw: Scalar;
  subscribeNumberRaw: Scalar;
  gsmNumberRaw: Scalar;
  imei1Raw: Scalar;
  imei2Raw: Scalar;
  locationRaw: Scalar;
  radioTypeRaw: Scalar;
  groupingChannelRaw: Scalar;
  snapshotAt: Scalar;
};

/** Section 2.1 — preventive schedules. */
export type FingerprintSchedule = {
  id: Scalar;
  reportDeviceId: Scalar;
  plannedCurrent: Scalar;
  realizedCurrent: Scalar;
  description: Scalar;
  plannedNext: Scalar;
};

/** Section 2.2 — call activities / durations. */
export type FingerprintDuration = {
  id: Scalar;
  reportDeviceId: Scalar;
  rawDuration: Scalar;
  durationMinutes: Scalar;
  durationSeconds: Scalar;
  note: Scalar;
};

/** Section 2.3 — device management (battery / WiFi / GSM). */
export type FingerprintManagement = {
  id: Scalar;
  reportDeviceId: Scalar;
  lastCheckedRaw: Scalar;
  batteryLevelRaw: Scalar;
  wifiCurrentRaw: Scalar;
  wifiPrevRaw: Scalar;
  wifiComparisonRaw: Scalar;
  gsmCurrentRaw: Scalar;
  gsmPrevRaw: Scalar;
  gsmComparisonRaw: Scalar;
  gsm80PctRaw: Scalar;
};

/** Section 2.4 — preventive inspection, one row per (device, parameter). */
export type FingerprintInspection = {
  id: Scalar;
  reportDeviceId: Scalar;
  parameterCode: Scalar;
  status: Scalar;
  findingNote: Scalar;
};

/** Section 2.5 — corrective maintenance. */
export type FingerprintCorrective = {
  id: Scalar;
  reportDeviceId: Scalar;
  entryDate: Scalar;
  aliasText: Scalar;
  locationText: Scalar;
  anomaly: Scalar;
  solution: Scalar;
  status: Scalar;
};

/** Section 2.6 — schedule realization link. */
export type FingerprintScheduleLink = {
  url: Scalar;
  displayName: Scalar;
};

/**
 * Section 2.7 — evidence. The assembled contract only exposes row ids, but the
 * generator embeds the actual image BYTES, and `uploadEvidence` replaces a row
 * in place (`reportEvidence.update`) while minting a fresh `objectKey`. The
 * byte-identity fields below are therefore what makes an evidence replacement
 * invalidate reuse; hashing the id alone would not.
 */
export type FingerprintEvidence = {
  id: Scalar;
  reportDeviceId: Scalar;
  evidenceType: Scalar;
  slotIndex: Scalar;
  fileName: Scalar;
  objectKey: Scalar;
  mimeType: Scalar;
  fileSize: Scalar;
  width: Scalar;
  height: Scalar;
};

/** Surat Izin Masuk Instalasi attachment (scanned upload). */
export type FingerprintPermit = {
  id: Scalar;
  fileName: Scalar;
  objectKey: Scalar;
  mimeType: Scalar;
  fileSize: Scalar;
};

export type ReportContentFingerprintInput = {
  report: FingerprintReport;
  devices: FingerprintDevice[];
  schedules: FingerprintSchedule[];
  durations: FingerprintDuration[];
  managements: FingerprintManagement[];
  inspections: FingerprintInspection[];
  corrective: FingerprintCorrective[];
  scheduleLink: FingerprintScheduleLink | null;
  evidences: FingerprintEvidence[];
  permit: FingerprintPermit | null;
};

/**
 * Normalize to a JSON-safe canonical form:
 *  - `undefined` becomes `null`, so adding or removing a field changes the hash
 *    instead of silently disappearing (as `JSON.stringify` would do);
 *  - `Date` becomes an ISO string;
 *  - `-0` becomes `0`.
 */
function normalize(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'number') return Object.is(value, -0) ? 0 : value;
  if (Array.isArray(value)) return value.map(normalize);
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      out[key] = normalize((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  // Functions/symbols/bigints never legitimately reach here; stringify them so
  // the fingerprint stays total rather than throwing mid-generation.
  return String(value);
}

/**
 * Serialize with recursively sorted object keys. Arrays keep their order: the
 * caller is responsible for a deterministic row order, because array order is
 * semantically meaningful (device order drives table row order).
 */
function stableStringify(value: unknown): string {
  return JSON.stringify(normalize(value));
}

/**
 * Compute the content fingerprint. Pure and deterministic: the same input
 * always yields the same 64-character hex digest, independent of key order.
 *
 * Each collection is projected onto the declared field set rather than hashed
 * as-is. That keeps the fingerprint stable if a caller ever passes a whole
 * Prisma row (which carries `createdAt`, `updatedAt`, `status`, `generatedAt`,
 * `uploadedBy`, …): extra columns must never move the hash, and a missing
 * column must never silently vanish from it.
 */
export function computeReportContentFingerprint(
  input: ReportContentFingerprintInput,
): string {
  const r = input.report ?? {};
  const payload = {
    v: CONTENT_FINGERPRINT_VERSION,
    report: {
      title: r.title,
      region: r.region,
      area: r.area,
      periodStart: r.periodStart,
      periodEnd: r.periodEnd,
      contractNumber: r.contractNumber,
      templateVersion: r.templateVersion,
      reportVersion: r.reportVersion,
    },
    devices: (input.devices ?? []).map((d) => ({
      id: d.id,
      deviceId: d.deviceId,
      aliasRaw: d.aliasRaw,
      aliasNormalized: d.aliasNormalized,
      serialNumberRaw: d.serialNumberRaw,
      subscribeNumberRaw: d.subscribeNumberRaw,
      gsmNumberRaw: d.gsmNumberRaw,
      imei1Raw: d.imei1Raw,
      imei2Raw: d.imei2Raw,
      locationRaw: d.locationRaw,
      radioTypeRaw: d.radioTypeRaw,
      groupingChannelRaw: d.groupingChannelRaw,
      snapshotAt: d.snapshotAt,
    })),
    schedules: (input.schedules ?? []).map((s) => ({
      id: s.id,
      reportDeviceId: s.reportDeviceId,
      plannedCurrent: s.plannedCurrent,
      realizedCurrent: s.realizedCurrent,
      description: s.description,
      plannedNext: s.plannedNext,
    })),
    durations: (input.durations ?? []).map((d) => ({
      id: d.id,
      reportDeviceId: d.reportDeviceId,
      rawDuration: d.rawDuration,
      durationMinutes: d.durationMinutes,
      durationSeconds: d.durationSeconds,
      note: d.note,
    })),
    managements: (input.managements ?? []).map((m) => ({
      id: m.id,
      reportDeviceId: m.reportDeviceId,
      lastCheckedRaw: m.lastCheckedRaw,
      batteryLevelRaw: m.batteryLevelRaw,
      wifiCurrentRaw: m.wifiCurrentRaw,
      wifiPrevRaw: m.wifiPrevRaw,
      wifiComparisonRaw: m.wifiComparisonRaw,
      gsmCurrentRaw: m.gsmCurrentRaw,
      gsmPrevRaw: m.gsmPrevRaw,
      gsmComparisonRaw: m.gsmComparisonRaw,
      gsm80PctRaw: m.gsm80PctRaw,
    })),
    inspections: (input.inspections ?? []).map((i) => ({
      id: i.id,
      reportDeviceId: i.reportDeviceId,
      parameterCode: i.parameterCode,
      status: i.status,
      findingNote: i.findingNote,
    })),
    corrective: (input.corrective ?? []).map((c) => ({
      id: c.id,
      reportDeviceId: c.reportDeviceId,
      entryDate: c.entryDate,
      aliasText: c.aliasText,
      locationText: c.locationText,
      anomaly: c.anomaly,
      solution: c.solution,
      status: c.status,
    })),
    scheduleLink: input.scheduleLink
      ? { url: input.scheduleLink.url, displayName: input.scheduleLink.displayName }
      : null,
    evidences: (input.evidences ?? []).map((e) => ({
      id: e.id,
      reportDeviceId: e.reportDeviceId,
      evidenceType: e.evidenceType,
      slotIndex: e.slotIndex,
      fileName: e.fileName,
      objectKey: e.objectKey,
      mimeType: e.mimeType,
      fileSize: e.fileSize,
      width: e.width,
      height: e.height,
    })),
    permit: input.permit
      ? {
          id: input.permit.id,
          fileName: input.permit.fileName,
          objectKey: input.permit.objectKey,
          mimeType: input.permit.mimeType,
          fileSize: input.permit.fileSize,
        }
      : null,
  };
  return createHash('sha256').update(stableStringify(payload)).digest('hex');
}

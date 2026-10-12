import { createHash } from 'crypto';
import { parse } from 'csv-parse/sync';

export const DEVICE_REQUIRED_COLUMNS = [
  'Lokasi',
  'Alias',
  'Tipe Radio POC',
  'Serial Number (SN)',
  'Subscribe Number',
  'GSM Number',
  'IMEI 1',
  'IMEI 2',
] as const;

export const MAX_CSV_BYTES = 10 * 1024 * 1024;

export type ImportStage =
  | 'IMPORT_RECEIVED'
  | 'FILE_VALIDATED'
  | 'PARSED'
  | 'SCHEMA_VALIDATED'
  | 'CONFLICT_ANALYZED'
  | 'READY_TO_IMPORT'
  | 'IMPORTED';

export type ImportFailure =
  | 'FILE_REJECTED'
  | 'PARSE_FAILED'
  | 'SCHEMA_INVALID'
  | 'IMPORT_FAILED';

export type ConflictClass =
  | 'FILE_SOURCE_CONFLICT'
  | 'MASTER_DATA_CONFLICT'
  | 'DOMAIN_AMBIGUITY';

export type DeviceRowRaw = {
  lokasi: string;
  alias: string;
  radioType: string;
  serialNumber: string;
  subscribeNumber: string;
  gsmNumber: string;
  imei1: string;
  imei2: string;
};

export type DeviceRowAnalysis = {
  lineNo: number;
  raw: DeviceRowRaw;
  aliasNormalized: string;
  valid: boolean;
  errors: string[];
  duplicateInFile: boolean;
  duplicateInDb: boolean;
};

export type MasterConflict = {
  code: string;
  class: Extract<ConflictClass, 'MASTER_DATA_CONFLICT'>;
  fieldName: string;
  existingValue: string | null;
  incomingValue: string | null;
  severity: 'REVIEW_REQUIRED';
  lineNo: number;
};

export type SchemaValidation = {
  passed: boolean;
  missingColumns: string[];
  duplicateColumns: string[];
  unexpectedColumns: string[];
  errors: string[];
};

export type DeviceCsvPreview = {
  sourceFileName: string;
  fileHash: string;
  rowCount: number;
  columns: string[];
  schema: SchemaValidation;
  rows: DeviceRowAnalysis[];
  previewRows: DeviceRowAnalysis[];
  masterConflicts: MasterConflict[];
  domainNotes: string[];
  readyToImport: boolean;
};

export function sha256Bytes(buf: Buffer): string {
  return createHash('sha256').update(buf).digest('hex');
}

export function normalizeAlias(raw: string): string {
  return raw.replace(/^\s+|\s+$/g, '').replace(/\s+/g, ' ');
}

function hasBinaryContent(buf: Buffer): boolean {
  return buf.includes(0);
}

export function validateCsvUpload(file: {
  originalname: string;
  mimetype?: string;
  size: number;
  buffer: Buffer;
}): { fileName: string; fileHash: string } {
  const rawName = file.originalname || '';
  if (!rawName || rawName.includes('..') || /[/\\]/.test(rawName) || /[<>:"|?*\x00-\x1f]/.test(rawName)) {
    throw Object.assign(new Error('FILE_REJECTED: unsafe filename'), { code: 'FILE_REJECTED' });
  }
  const name = rawName.split(/[/\\]/).pop() || '';
  if (!/\.csv$/i.test(name)) {
    throw Object.assign(new Error('FILE_REJECTED: only .csv extension is supported'), { code: 'FILE_REJECTED' });
  }
  if (file.size > MAX_CSV_BYTES || file.buffer.length > MAX_CSV_BYTES) {
    throw Object.assign(new Error('FILE_REJECTED: file exceeds 10MB limit'), { code: 'FILE_REJECTED' });
  }
  if (file.size === 0 || file.buffer.length === 0) {
    throw Object.assign(new Error('FILE_REJECTED: empty file'), { code: 'FILE_REJECTED' });
  }
  if (hasBinaryContent(file.buffer)) {
    throw Object.assign(new Error('FILE_REJECTED: binary content is not valid CSV'), { code: 'FILE_REJECTED' });
  }
  const text = file.buffer.toString('utf8');
  // U+FFFD replacement char appears when bytes are not valid UTF-8.
  if (text.includes('\uFFFD') && !file.buffer.equals(Buffer.from(text, 'utf8'))) {
    throw Object.assign(new Error('FILE_REJECTED: unsupported encoding (UTF-8 required)'), { code: 'FILE_REJECTED' });
  }
  return { fileName: name, fileHash: sha256Bytes(file.buffer) };
}

export function parseDeviceCsv(buffer: Buffer): { headers: string[]; records: Record<string, string>[] } {
  let text = buffer.toString('utf8');
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  try {
    const records = parse(text, {
      columns: false,
      skip_empty_lines: true,
      trim: false,
      relax_column_count: false,
    }) as string[][];
    if (records.length === 0) return { headers: [], records: [] };
    const headers = (records[0] as string[]).map((h) => String(h ?? '').replace(/^\s+|\s+$/g, '').replace(/^"|"$/g, ''));
    const out: Record<string, string>[] = [];
    for (let i = 1; i < records.length; i++) {
      const cells = records[i] as string[];
      if (cells.length !== headers.length) {
        throw Object.assign(
          new Error(`PARSE_FAILED: row ${i + 1} has ${cells.length} cells, expected ${headers.length}`),
          { code: 'PARSE_FAILED' },
        );
      }
      const rec: Record<string, string> = {};
      headers.forEach((h, idx) => {
        rec[h] = cells[idx] ?? '';
      });
      out.push(rec);
    }
    return { headers, records: out };
  } catch (e: any) {
    if (e?.code === 'PARSE_FAILED') throw e;
    throw Object.assign(new Error(`PARSE_FAILED: ${(e as Error)?.message ?? 'malformed CSV'}`), { code: 'PARSE_FAILED' });
  }
}

export function validateDeviceSchema(headers: string[]): SchemaValidation {
  const missingColumns = DEVICE_REQUIRED_COLUMNS.filter((h) => !headers.includes(h as string));
  const seen = new Map<string, number>();
  for (const h of headers) seen.set(h, (seen.get(h) ?? 0) + 1);
  const duplicateColumns = [...seen.entries()].filter(([, n]) => n > 1).map(([h]) => h);
  const unexpectedColumns = headers.filter((h) => !(DEVICE_REQUIRED_COLUMNS as readonly string[]).includes(h));
  const errors: string[] = [];
  if (missingColumns.length) errors.push(`missing columns: ${missingColumns.join(', ')}`);
  if (duplicateColumns.length) errors.push(`duplicate columns: ${duplicateColumns.join(', ')}`);
  const passed = missingColumns.length === 0 && duplicateColumns.length === 0;
  return { passed, missingColumns, duplicateColumns, unexpectedColumns, errors };
}

function isDash(v: string): boolean {
  return v.trim() === '-';
}

export function validateDeviceRowCells(rec: Record<string, string>): { valid: boolean; errors: string[]; row: DeviceRowRaw; aliasNormalized: string } {
  const errors: string[] = [];
  const row: DeviceRowRaw = {
    lokasi: rec['Lokasi'] ?? '',
    alias: rec['Alias'] ?? '',
    radioType: rec['Tipe Radio POC'] ?? '',
    serialNumber: rec['Serial Number (SN)'] ?? '',
    subscribeNumber: rec['Subscribe Number'] ?? '',
    gsmNumber: rec['GSM Number'] ?? '',
    imei1: rec['IMEI 1'] ?? '',
    imei2: rec['IMEI 2'] ?? '',
  };
  const aliasNormalized = normalizeAlias(row.alias);
  if (!aliasNormalized) errors.push('Alias required');
  if (aliasNormalized.length > 120) errors.push('Alias too long');
  const sn = row.serialNumber.trim();
  if (!sn) errors.push('SN required');
  else if (!/^[0-9A-Z\-]+$/i.test(sn)) errors.push('SN invalid chars');
  const sub = row.subscribeNumber.trim();
  if (!sub) errors.push('Subscribe Number required');
  else if (!/^\d{7}$/.test(sub)) errors.push('Subscribe Number must be 7 digits STRING');
  const gsm = row.gsmNumber.trim();
  if (gsm && !isDash(gsm) && !/^08\d{8,11}$/.test(gsm)) errors.push('GSM format invalid');
  if (!row.lokasi.trim()) errors.push('Lokasi required');
  if (!row.radioType.trim()) errors.push('Tipe Radio POC required');
  for (const [key, label] of [['imei1', 'IMEI 1'], ['imei2', 'IMEI 2']] as const) {
    const v = row[key].trim();
    if (v && !isDash(v) && !/^\d{15}$/.test(v)) errors.push(`${label} must be 15 digits or "-"`);
  }
  return { valid: errors.length === 0, errors, row, aliasNormalized };
}

export type ExistingDeviceLite = {
  id: string;
  aliasRaw: string;
  aliasNormalized: string | null;
  location: string;
  radioType: string;
  serialNumber: string;
  subscribeNumber: string;
  gsmNumber: string | null;
  imei1: string | null;
  imei2: string | null;
};

function storedOrNull(v: string): string | null {
  const t = v.trim();
  if (!t || isDash(t)) return null;
  return t;
}

export function detectMasterConflicts(
  rows: DeviceRowAnalysis[],
  existing: ExistingDeviceLite[],
): { conflicts: MasterConflict[]; duplicateInDbLines: Set<number> } {
  const bySub = new Map(existing.map((d) => [d.subscribeNumber, d]));
  const byAlias = new Map(existing.map((d) => [normalizeAlias(d.aliasRaw), d]));
  const bySn = new Map(existing.map((d) => [d.serialNumber, d]));
  const conflicts: MasterConflict[] = [];
  const duplicateInDbLines = new Set<number>();
  const FIELDS: { key: 'aliasRaw' | 'location' | 'radioType' | 'serialNumber' | 'gsmNumber' | 'imei1' | 'imei2'; code: string; incoming: (r: DeviceRowRaw) => string | null }[] = [
    { key: 'aliasRaw', code: 'ALIAS_CHANGED', incoming: (r) => r.alias },
    { key: 'location', code: 'LOCATION_CHANGED', incoming: (r) => r.lokasi.trim() },
    { key: 'radioType', code: 'RADIO_TYPE_CHANGED', incoming: (r) => r.radioType.trim() },
    { key: 'serialNumber', code: 'SERIAL_CHANGED', incoming: (r) => r.serialNumber.trim() },
    { key: 'gsmNumber', code: 'GSM_CHANGED', incoming: (r) => storedOrNull(r.gsmNumber) },
    { key: 'imei1', code: 'IMEI1_CHANGED', incoming: (r) => storedOrNull(r.imei1) },
    { key: 'imei2', code: 'IMEI2_CHANGED', incoming: (r) => storedOrNull(r.imei2) },
  ];
  for (const a of rows) {
    if (!a.valid) continue;
    const sub = a.raw.subscribeNumber.trim();
    const match = bySub.get(sub);
    if (match) {
      duplicateInDbLines.add(a.lineNo);
      for (const f of FIELDS) {
        const incoming = f.incoming(a.raw);
        const current = (match as any)[f.key] as string | null;
        const curNorm = f.key === 'aliasRaw' ? normalizeAlias(String(current ?? '')) : current;
        const incNorm = f.key === 'aliasRaw' ? normalizeAlias(String(incoming ?? '')) : incoming;
        if ((curNorm ?? null) !== (incNorm ?? null)) {
          conflicts.push({
            code: f.code,
            class: 'MASTER_DATA_CONFLICT',
            fieldName: f.code === 'ALIAS_CHANGED' ? 'aliasRaw' : f.key,
            existingValue: current,
            incomingValue: incoming,
            severity: 'REVIEW_REQUIRED',
            lineNo: a.lineNo,
          });
        }
      }
      continue;
    }
    const aliasHit = byAlias.get(a.aliasNormalized);
    const snHit = bySn.get(a.raw.serialNumber.trim());
    const other = aliasHit && aliasHit.subscribeNumber !== sub ? aliasHit : snHit && snHit.subscribeNumber !== sub ? snHit : null;
    if (other) {
      duplicateInDbLines.add(a.lineNo);
      conflicts.push({
        code: 'IDENTITY_AMBIGUITY',
        class: 'MASTER_DATA_CONFLICT',
        fieldName: 'subscribeNumber',
        existingValue: other.subscribeNumber,
        incomingValue: sub,
        severity: 'REVIEW_REQUIRED',
        lineNo: a.lineNo,
      });
    }
  }
  return { conflicts, duplicateInDbLines };
}

export function analyzeDeviceRecords(
  headers: string[],
  records: Record<string, string>[],
  existing: ExistingDeviceLite[],
  baseLineNo = 2,
): { schema: SchemaValidation; rows: DeviceRowAnalysis[]; conflicts: MasterConflict[] } {
  const schema = validateDeviceSchema(headers);
  const rows: DeviceRowAnalysis[] = [];
  const subSeen = new Map<string, number>();
  const snSeen = new Map<string, number>();
  const aliasSeen = new Map<string, number>();
  records.forEach((rec, idx) => {
    const lineNo = baseLineNo + idx;
    const { valid, errors, row, aliasNormalized } = validateDeviceRowCells(rec);
    const sub = row.subscribeNumber.trim();
    const sn = row.serialNumber.trim();
    const dup = (sub && subSeen.has(sub)) || (sn && snSeen.has(sn)) || (aliasNormalized && aliasSeen.has(aliasNormalized));
    if (sub) subSeen.set(sub, (subSeen.get(sub) ?? 0) + 1);
    if (sn) snSeen.set(sn, (snSeen.get(sn) ?? 0) + 1);
    if (aliasNormalized) aliasSeen.set(aliasNormalized, (aliasSeen.get(aliasNormalized) ?? 0) + 1);
    const allErrors = [...errors, ...(dup ? ['duplicate in file'] : [])];
    rows.push({ lineNo, raw: row, aliasNormalized, valid: valid && !dup, errors: allErrors, duplicateInFile: !!dup, duplicateInDb: false });
  });
  const { conflicts, duplicateInDbLines } = schema.passed
    ? detectMasterConflicts(rows, existing)
    : { conflicts: [], duplicateInDbLines: new Set<number>() };
  for (const r of rows) {
    if (duplicateInDbLines.has(r.lineNo)) r.duplicateInDb = true;
  }
  return { schema, rows, conflicts };
}

export function buildDeviceCsvPreview(
  buffer: Buffer,
  sourceFileName: string,
  existing: ExistingDeviceLite[],
): DeviceCsvPreview {
  const fileHash = sha256Bytes(buffer);
  const { headers, records } = parseDeviceCsv(buffer);
  const { schema, rows, conflicts } = analyzeDeviceRecords(headers, records, existing, 2);
  const domainNotes = [
    'B04/B05/B06/B13b, SKU/SKUD, P-1, 0000175 gap stay raw/TBD — recorded as DOMAIN_AMBIGUITY notes, never auto-corrected.',
    'Dash ("-") and empty IMEI/GSM values are valid raw data per raw-only contract; storage maps them to NULL (documented, not silent).',
  ];
  const readyToImport = schema.passed && rows.length > 0 && rows.some((r) => r.valid);
  return {
    sourceFileName,
    fileHash,
    rowCount: records.length,
    columns: headers,
    schema,
    rows,
    previewRows: rows.slice(0, 20),
    masterConflicts: conflicts,
    domainNotes,
    readyToImport,
  };
}

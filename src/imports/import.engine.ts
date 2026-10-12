import { createHash } from 'crypto';
import * as fs from 'fs';
import { PrismaService } from '../prisma/prisma.service';

const EXPECTED_DEVICE_HEADERS = ['Lokasi','Alias','Tipe Radio POC','Serial Number (SN)','Subscribe Number','GSM Number','IMEI 1','IMEI 2'];
const EXPECTED_GROUPING_HEADERS = ['Alias','Lokasi','Grouping / Channel'];

export type PreviewRow = { raw: Record<string,string>; normalizedAlias: string; valid: boolean; errors: string[]; duplicateInFile: boolean; duplicateInDb: boolean; gsmNormalized: string|null; imei1Normalized: string|null; imei2Normalized: string|null; };

function normalizeAlias(raw: string): string {
  return raw.replace(/^\s+|\s+$/g, '').replace(/\s+/g, ' ');
}

function normalizeGsm(raw: string): string|null {
  const t = raw.trim();
  if (!t || t === '-' ) return null;
  if (t === '—' || t === '–') return null;
  return t;
}

function isDash(raw: string): boolean { return raw.trim() === '-'; }

export function validateDeviceRow(raw: Record<string,string>): { valid: boolean; errors: string[]; gsmNormalized: string|null; imei1Normalized: string|null; imei2Normalized: string|null; } {
  const errors: string[] = [];
  const alias = (raw['Alias'] ?? '').trim();
  if (!alias) errors.push('Alias required');
  if (alias.length > 120) errors.push('Alias too long');
  const sn = (raw['Serial Number (SN)'] ?? '').trim();
  if (!sn) errors.push('SN required');
  if (sn && !/^[0-9A-Z\-]+$/i.test(sn)) errors.push('SN invalid chars');
  const sub = (raw['Subscribe Number'] ?? '').trim();
  if (!sub) errors.push('Subscribe Number required');
  else if (!/^\d{7}$/.test(sub)) errors.push('Subscribe Number must be 7 digits STRING');
  if (sub && sub !== String(sub)) errors.push('Subscribe STRING violation');
  const gsmRaw = raw['GSM Number'] ?? '';
  const gsmN = normalizeGsm(gsmRaw);
  if (gsmN && !/^08\d{8,11}$/.test(gsmN)) errors.push('GSM format invalid');
  const loc = (raw['Lokasi'] ?? '').trim();
  if (!loc) errors.push('Lokasi required');
  const radio = (raw['Tipe Radio POC'] ?? '').trim();
  if (!radio) errors.push('Tipe Radio POC required');
  const imei1Raw = (raw['IMEI 1'] ?? '').trim();
  let imei1N: string|null = null;
  if (imei1Raw && !isDash(imei1Raw)) {
    if (!/^\d{15}$/.test(imei1Raw)) errors.push('IMEI 1 must be 15 digits or "-"');
    else imei1N = imei1Raw;
  }
  const imei2Raw = (raw['IMEI 2'] ?? '').trim();
  let imei2N: string|null = null;
  if (imei2Raw && !isDash(imei2Raw)) {
    if (!/^\d{15}$/.test(imei2Raw)) errors.push('IMEI 2 must be 15 digits or "-"');
    else imei2N = imei2Raw;
  }
  return { valid: errors.length === 0, errors, gsmNormalized: gsmN, imei1Normalized: imei1N, imei2Normalized: imei2N };
}

export function parseCsvHeaders(firstLine: string): string[] {
  const headers: string[] = [];
  let cur = ''; let inQ = false;
  for (const ch of firstLine) {
    if (ch === '"') inQ = !inQ;
    else if (ch === ',' && !inQ) { headers.push(cur.trim().replace(/^"|"$/g,'')); cur=''; }
    else cur += ch;
  }
  headers.push(cur.trim().replace(/^"|"$/g,''));
  return headers;
}

export function parseCsvFile(path: string): { headers: string[]; rows: Record<string,string>[]; fileHash: string; } {
  const content = fs.readFileSync(path, 'utf-8');
  const hash = createHash('sha256').update(content).digest('hex');
  const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) return { headers: [], rows: [], fileHash: hash };
  const headers = parseCsvHeaders(lines[0]);
  const rows: Record<string,string>[] = [];
  for (let i=1;i<lines.length;i++) {
    const vals: string[] = [];
    let cur=''; let inQ=false;
    for (const ch of lines[i]) {
      if (ch === '"') inQ=!inQ;
      else if (ch===',' && !inQ) { vals.push(cur.trim().replace(/^"|"$/g,'')); cur=''; }
      else cur+=ch;
    }
    vals.push(cur.trim().replace(/^"|"$/g,''));
    const rec: Record<string,string> = {};
    headers.forEach((h, idx) => rec[h] = (vals[idx] ?? '').trim());
    rows.push(rec);
  }
  return { headers, rows, fileHash: hash };
}

export type ImportPreview = {
  fileName: string;
  fileHash: string;
  headers: string[];
  expectedHeaders: string[];
  headerValid: boolean;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateInFile: number;
  preview: PreviewRow[];
  summary: { inserted: number; updated: number; skipped: number; failed: number; };
};

export async function buildDevicePreview(csvPath: string, prisma: PrismaService, sourceName: string): Promise<ImportPreview> {
  const { headers, rows, fileHash } = parseCsvFile(csvPath);
  const fileName = csvPath.split(/[/\\]/).pop() ?? sourceName;
  const headerValid = EXPECTED_DEVICE_HEADERS.every(h => headers.includes(h));
  const aliasSeen = new Map<string, number>();
  const subSeen = new Map<string, number>();
  const snSeen = new Map<string, number>();
  const existingAliases = new Set((await prisma.device.findMany({ select: { aliasRaw: true }})).map(d => d.aliasRaw));
  const existingSub = new Set((await prisma.device.findMany({ select: { subscribeNumber: true }})).map(d => d.subscribeNumber));
  const existingSn = new Set((await prisma.device.findMany({ select: { serialNumber: true }})).map(d => d.serialNumber));
  const preview: PreviewRow[] = [];
  let validRows=0, invalidRows=0, duplicateInFile=0;
  for (const raw of rows) {
    const alias = (raw['Alias'] ?? '').trim();
    const normalizedAlias = normalizeAlias(alias);
    const sub = (raw['Subscribe Number'] ?? '').trim();
    const sn = (raw['Serial Number (SN)'] ?? '').trim();
    const dupAliasFile = aliasSeen.has(normalizedAlias);
    const dupSubFile = subSeen.has(sub);
    const dupSnFile = snSeen.has(sn);
    const duplicateInFileFlag = !!(dupAliasFile || dupSubFile || dupSnFile);
    if (duplicateInFileFlag) duplicateInFile++;
    aliasSeen.set(normalizedAlias, (aliasSeen.get(normalizedAlias)??0)+1);
    if (sub) subSeen.set(sub, (subSeen.get(sub)??0)+1);
    if (sn) snSeen.set(sn, (snSeen.get(sn)??0)+1);
    const { valid, errors, gsmNormalized, imei1Normalized, imei2Normalized } = validateDeviceRow(raw);
    const duplicateInDb = existingAliases.has(alias) || existingSub.has(sub) || existingSn.has(sn);
    const rowValid = valid && !duplicateInFileFlag;
    if (rowValid) validRows++; else invalidRows++;
    preview.push({ raw, normalizedAlias, valid: rowValid, errors: [...errors, ...(duplicateInFileFlag ? ['duplicate in file'] : [])], duplicateInFile: duplicateInFileFlag, duplicateInDb, gsmNormalized, imei1Normalized, imei2Normalized });
  }
  const summary = { inserted: validRows, updated: 0, skipped: duplicateInFile, failed: rows.filter((_,i)=>!preview[i].valid).length - duplicateInFile };
  if (summary.failed < 0) summary.failed = 0;
  return { fileName, fileHash, headers, expectedHeaders: EXPECTED_DEVICE_HEADERS, headerValid, totalRows: rows.length, validRows, invalidRows, duplicateInFile, preview, summary };
}

export type GroupingPreview = { fileName: string; fileHash: string; headers: string[]; headerValid: boolean; totalRows: number; validRows: number; invalidRows: number; rows: { raw: Record<string,string>; aliasRaw: string; aliasNormalized: string; locationDetail: string; channelRaw: string; valid: boolean; errors: string[] }[]; };

export async function buildGroupingPreview(csvPath: string, prisma: PrismaService): Promise<GroupingPreview> {
  const { headers, rows, fileHash } = parseCsvFile(csvPath);
  const fileName = csvPath.split(/[/\\]/).pop() ?? 'grouping';
  const headerValid = EXPECTED_GROUPING_HEADERS.every(h => headers.includes(h));
  const out: GroupingPreview['rows'] = [];
  let validRows=0;
  for (const raw of rows) {
    const aliasRaw = (raw['Alias'] ?? '').trim();
    const aliasNormalized = normalizeAlias(aliasRaw);
    const locationDetail = (raw['Lokasi'] ?? '').trim();
    const channelRaw = (raw['Grouping / Channel'] ?? '').trim();
    const errors: string[] = [];
    if (!aliasRaw) errors.push('Alias required');
    if (!channelRaw) errors.push('Grouping / Channel required');
    if (channelRaw && !channelRaw.includes(',')) errors.push('channel_raw should contain comma list');
    if (channelRaw.includes('SKU') && !channelRaw.includes('SKUD')) {
      // SKU vs SKUD is raw preservation — not an error, just keep raw. No block.
    }
    const valid = errors.length===0;
    if (valid) validRows++;
    out.push({ raw, aliasRaw, aliasNormalized, locationDetail, channelRaw, valid, errors });
  }
  return { fileName, fileHash, headers, headerValid, totalRows: rows.length, validRows, invalidRows: rows.length - validRows, rows: out };
}

export async function runDeviceImport(csvPath: string, prisma: PrismaService, sourceName: string, reportId: string|null) {
  const preview = await buildDevicePreview(csvPath, prisma, sourceName);
  const importLog = await prisma.importLog.create({ data: {
    reportId: reportId ?? null,
    sourceName,
    sourceType: 'DEVICES_CSV',
    fileName: preview.fileName,
    fileHash: preview.fileHash,
    status: 'PENDING',
    inserted: 0, updated: 0, skipped: 0, failed: 0,
  }});
  let inserted=0, skipped=0, failed=0;
  for (const row of preview.preview) {
    if (!row.valid) {
      failed++;
      await prisma.conflictRecord.create({ data: {
        importLogId: importLog.id,
        fieldName: row.errors.includes('duplicate in file') ? 'alias/serial/subscribe duplicate' : 'validation',
        sourceValue: row.raw['Alias'] ?? '',
        existingValue: row.duplicateInDb ? 'exists in DB' : null,
        sourceName,
        normalizedMatch: row.normalizedAlias,
      }});
      continue;
    }
    if (row.duplicateInDb) {
      skipped++;
      await prisma.conflictRecord.create({ data: {
        importLogId: importLog.id,
        fieldName: 'alias/serial/subscribe exists',
        sourceValue: row.raw['Alias'] ?? '',
        existingValue: 'exists',
        sourceName,
        normalizedMatch: row.normalizedAlias,
      }});
      continue;
    }
    const r = row.raw;
    await prisma.device.create({ data: {
      aliasRaw: r['Alias'].trim(),
      aliasNormalized: row.normalizedAlias,
      location: r['Lokasi'].trim(),
      radioType: r['Tipe Radio POC'].trim(),
      serialNumber: r['Serial Number (SN)'].trim(),
      subscribeNumber: r['Subscribe Number'].trim(),
      gsmNumber: row.gsmNormalized,
      imei1: r['IMEI 1']?.trim() && !isDash(r['IMEI 1']) ? r['IMEI 1'].trim() : null,
      imei2: r['IMEI 2']?.trim() && !isDash(r['IMEI 2']) ? r['IMEI 2'].trim() : null,
    }});
    inserted++;
  }
  await prisma.importLog.update({ where: { id: importLog.id }, data: {
    status: failed ? 'SUCCESS_WITH_CONFLICTS' : 'SUCCESS',
    inserted, skipped, failed,
  }});
  return { preview, importLogId: importLog.id, inserted, skipped, failed, duplicateInFile: preview.duplicateInFile };
}

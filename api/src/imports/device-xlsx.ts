import ExcelJS from 'exceljs';

export const DEVICE_XLSX_SHEET = 'Rekapitulasi Perangkat';
export const MAX_XLSX_BYTES = 10 * 1024 * 1024;

function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : String(value);
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    const v = value as ExcelJS.CellRichTextValue | ExcelJS.CellHyperlinkValue | ExcelJS.CellFormulaValue;
    if ('richText' in v && Array.isArray((v as ExcelJS.CellRichTextValue).richText)) {
      return (v as ExcelJS.CellRichTextValue).richText.map((t) => t.text).join('');
    }
    if ('result' in v) return cellText((v as ExcelJS.CellFormulaValue).result as ExcelJS.CellValue);
    if ('text' in v) return String((v as { text: unknown }).text ?? '');
  }
  return String(value ?? '');
}

function headerKey(raw: string): string {
  return raw.replace(/^\s+|\s+$/g, '').replace(/\s+/g, ' ');
}

export function validateXlsxUpload(file: {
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
  if (!/\.xlsx$/i.test(name)) {
    throw Object.assign(new Error('FILE_REJECTED: only .xlsx extension is supported'), { code: 'FILE_REJECTED' });
  }
  if (file.size > MAX_XLSX_BYTES || file.buffer.length > MAX_XLSX_BYTES) {
    throw Object.assign(new Error('FILE_REJECTED: file exceeds 10MB limit'), { code: 'FILE_REJECTED' });
  }
  if (file.size === 0 || file.buffer.length === 0) {
    throw Object.assign(new Error('FILE_REJECTED: empty file'), { code: 'FILE_REJECTED' });
  }
  if (file.buffer[0] !== 0x50 || file.buffer[1] !== 0x4b) {
    throw Object.assign(new Error('FILE_REJECTED: not a valid OOXML workbook'), { code: 'FILE_REJECTED' });
  }
  const { createHash } = require('crypto');
  return { fileName: name, fileHash: createHash('sha256').update(file.buffer).digest('hex') };
}

export async function parseDeviceXlsx(buffer: Buffer): Promise<{ headers: string[]; records: Record<string, string>[]; sheet: string }> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buffer as any);
  } catch (e: any) {
    throw Object.assign(new Error(`PARSE_FAILED: corrupt workbook (${(e as Error)?.message ?? 'unreadable'})`), { code: 'PARSE_FAILED' });
  }
  const names = wb.worksheets.map((w) => w.name);
  const ws = wb.getWorksheet(DEVICE_XLSX_SHEET);
  if (!ws) {
    throw Object.assign(
      new Error(`SCHEMA_INVALID: required worksheet "${DEVICE_XLSX_SHEET}" not found (found: ${names.join(', ') || 'none'})`),
      { code: 'SCHEMA_INVALID' },
    );
  }
  let headerRowNo = -1;
  let headers: string[] = [];
  ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (headerRowNo !== -1) return;
    const vals: Record<number, string> = {};
    row.eachCell({ includeEmpty: true }, (cell) => {
      vals[Number((cell as { col?: unknown }).col)] = headerKey(cellText(cell.value));
    });
    const maxCol = Math.max(0, ...Object.keys(vals).map(Number));
    const cleaned: string[] = [];
    for (let c = 1; c <= maxCol; c++) cleaned.push(vals[c] ?? '');
    if (cleaned.includes('Subscribe Number') && cleaned.includes('Alias')) {
      headerRowNo = rowNumber;
      headers = cleaned;
    }
  });
  if (headerRowNo === -1) {
    throw Object.assign(new Error('SCHEMA_INVALID: header row with Subscribe Number + Alias not found'), { code: 'SCHEMA_INVALID' });
  }
  const records: Record<string, string>[] = [];
  ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber <= headerRowNo) return;
    const cells: Record<number, string> = {};
    row.eachCell({ includeEmpty: true }, (cell) => {
      cells[Number((cell as { col?: unknown }).col)] = cellText(cell.value);
    });
    const rowVals = headers.map((_, idx) => cells[idx + 1] ?? '');
    if (rowVals.every((v) => v.trim() === '')) return;
    const rec: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rec[h] = rowVals[idx] ?? '';
    });
    records.push(rec);
  });
  return { headers, records, sheet: ws.name };
}

export function isXlsxFilename(name: string): boolean {
  return /\.xlsx$/i.test(name || '');
}

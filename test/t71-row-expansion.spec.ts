import { DocxTemplateService } from '../src/report-generator/docx-template.service';
import { Section21Service } from '../src/report-generator/section/section-21.service';
import { Section22Service } from '../src/report-generator/section/section-22.service';
import { Section23Service } from '../src/report-generator/section/section-23.service';
import { Section24Service } from '../src/report-generator/section/section-24.service';
import { Section25Service } from '../src/report-generator/section/section-25.service';
import { Section27Service } from '../src/report-generator/section/section-27.service';
import { DocxStructureValidator } from '../src/report-generator/validation/docx-structure.validator';
import { DocxFidelityValidator } from '../src/report-generator/validation/docx-fidelity.validator';
import type { Document, Element } from '@xmldom/xmldom';

const tpl = new DocxTemplateService();
const s21 = new Section21Service(tpl);
const s22 = new Section22Service(tpl);
const s23 = new Section23Service(tpl);
const s24 = new Section24Service(tpl);
const s25 = new Section25Service(tpl);
const s27 = new Section27Service(tpl);
const structValidator = new DocxStructureValidator(tpl);
const fidelityValidator = new DocxFidelityValidator();

// subscribe base 200: avoids the forbidden 0000175 string (160+15 would hit it)
const mkDevices = (n: number, prefix = 'DEV') =>
  Array.from({ length: n }, (_, i) => ({
    aliasRaw: `(REG 1) ${prefix}_${String(i).padStart(2, '0')}`,
    subscribeNumberRaw: String(200 + i).padStart(7, '0'),
  }));

function freshDoc(): Document {
  const { zip } = tpl.loadZip();
  return tpl.parseDocXml(tpl.getDocXml(zip));
}

function table(doc: Document, gridCols: number, baseRows: number): Element {
  const t = tpl.findTableBySignature(doc, gridCols, baseRows);
  if (!t) throw new Error(`table gridCols=${gridCols} base=${baseRows} not found`);
  return t;
}

function allTrs(t: Element): Element[] {
  return Array.from(t.childNodes).filter(n => (n as Element).nodeName === 'w:tr') as Element[];
}

function aliasOf(tr: Element): string {
  return tpl.getCellText(tpl.getLogicalCells(tr)[1]).trim();
}

function injectAll(doc: Document, devices: any[], opts?: { durations?: (number | null)[]; mixed24?: boolean }) {
  s21.inject(doc, devices as any, devices.map(d => ({
    aliasRaw: d.aliasRaw, plannedCurrent: null, realizedCurrent: null, description: null, plannedNext: null,
  })));
  const durRows = devices.map((d, i) => ({
    aliasRaw: d.aliasRaw, subscribeNumber: d.subscribeNumberRaw,
    displayValue: opts?.durations && opts.durations[i] != null ? (() => {
      const secs = opts.durations[i]!;
      const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    })() : null,
  }));
  const total = opts?.durations ? (() => {
    const totalSecs = opts.durations!.reduce((a: number, v) => a + (v ?? 0), 0);
    const h = Math.floor(totalSecs / 3600), m = Math.floor((totalSecs % 3600) / 60), s = totalSecs % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  })() : null;
  const hasAny = opts?.durations ? opts.durations.some(v => v != null) : false;
  s22.inject(doc, devices as any, durRows as any, hasAny ? total : null);
  s23.inject(doc, devices as any, devices.map(d => ({
    aliasRaw: d.aliasRaw, lastCheckedRaw: null, batteryLevelRaw: null,
    wifiCurrentRaw: null, wifiPrevRaw: null, wifiComparisonRaw: null,
    gsmCurrentRaw: null, gsmPrevRaw: null, gsmComparisonRaw: null, gsm80PctRaw: null,
  })));
  s24.inject(doc, devices as any, devices.map((d, i) => ({
    aliasRaw: d.aliasRaw,
    softwareOs: opts?.mixed24 && i === 0 ? 'O' : null,
    softwareApp: opts?.mixed24 && i === 0 ? 'N' : null,
    hardwareCamera: opts?.mixed24 && i === 0 ? 'O' : null,
    hardwareLcd: opts?.mixed24 && i === 0 ? 'N' : null,
    hardwareNetwork: opts?.mixed24 && i === 0 ? 'O' : null,
    hardwareCharge: opts?.mixed24 && i === 0 ? 'N' : null,
    systemModulation: opts?.mixed24 && i === 0 ? 'O' : null,
  })) as any);
  s27.inject(doc, devices as any, devices.map(d => ({ aliasRaw: d.aliasRaw, battery: [null, null], wlan: [null, null], gsm: [null, null] })), undefined);
}

function sdtIdsUnique(doc: Document): { total: number; unique: boolean } {
  const ids = Array.from(doc.getElementsByTagName('w:id')).map(e => (e as Element).getAttribute('w:val') || '');
  return { total: ids.length, unique: new Set(ids).size === ids.length };
}

describe('T.7.1 — dynamic row expansion + no silent data loss', () => {
  test('A — Lampung 13 devices renders 13 in every per-device section', () => {
    const doc = freshDoc();
    const devices = mkDevices(13, 'LAMP');
    injectAll(doc, devices);
    expect(allTrs(table(doc, 7, 14)).length).toBe(14);
    expect(allTrs(table(doc, 4, 15)).length).toBe(15);
    expect(allTrs(table(doc, 10, 14)).length).toBe(14);
    expect(allTrs(table(doc, 16, 16)).length).toBe(16);
    expect(allTrs(table(doc, 5, 14)).length).toBe(14);
    const t5 = table(doc, 16, 16);
    for (const tr of allTrs(t5).slice(3)) {
      expect(tpl.getLogicalCells(tr).length).toBe(16);
    }
    expect(sdtIdsUnique(doc).unique).toBe(true);
    const post = structValidator.validate(doc);
    expect(post.checks.filter(c => !c.pass).map(c => c.id)).toEqual([]);
    expect(post.passed).toBe(true);
  });

  test('B — Medan 30 devices renders 30 in 2.1/2.2/2.3/2.4/2.7', () => {
    const doc = freshDoc();
    const devices = mkDevices(30, 'MDN');
    injectAll(doc, devices);
    const t2 = table(doc, 7, 14);
    const t3 = table(doc, 4, 15);
    const t4 = table(doc, 10, 14);
    const t5 = table(doc, 16, 16);
    const t7 = table(doc, 5, 14);
    expect(allTrs(t2).length).toBe(31);
    expect(allTrs(t3).length).toBe(32);
    expect(allTrs(t4).length).toBe(31);
    expect(allTrs(t5).length).toBe(33);
    expect(allTrs(t7).length).toBe(31);
    for (const [t, head, foot] of [[t2, 1, 0], [t3, 1, 1], [t4, 1, 0], [t5, 3, 0], [t7, 1, 0]] as const) {
      const data = allTrs(t).slice(head, foot > 0 ? allTrs(t).length - foot : undefined);
      expect(data.map(aliasOf)).toEqual(devices.map(d => d.aliasRaw));
    }
    for (const tr of allTrs(t5).slice(3)) {
      expect(tpl.getLogicalCells(tr).length).toBe(16);
    }
    const t3rows = allTrs(t3);
    const lastTxt = Array.from(t3rows[t3rows.length - 1].getElementsByTagName('w:t')).map(n => n.textContent || '').join('');
    expect(lastTxt).toContain('Total');
    expect(sdtIdsUnique(doc).unique).toBe(true);
    const post = structValidator.validate(doc);
    expect(post.checks.filter(c => !c.pass).map(c => c.id)).toEqual([]);
    expect(post.passed).toBe(true);
    const { hash } = tpl.loadZip();
    const fid = fidelityValidator.validate(doc, hash, `${hash}-different`);
    expect(fid.checks.filter(c => !c.pass).map(c => c.id)).toEqual([]);
    expect(fid.passed).toBe(true);
  });

  test('C — Dumai 10 devices: 10 rendered, surplus rows cleared, no leakage', () => {
    const doc = freshDoc();
    const devices = mkDevices(10, 'DUM');
    injectAll(doc, devices);
    expect(allTrs(table(doc, 7, 14)).length).toBe(14);
    const t2data = allTrs(table(doc, 7, 14)).slice(1);
    expect(t2data.slice(0, 10).map(aliasOf)).toEqual(devices.map(d => d.aliasRaw));
    expect(t2data.slice(10).map(aliasOf)).toEqual(['', '', '']);
    // Surplus rows fully cleared: their dynamic cells hold no aliases/tokens.
    // (Static 1.x template sample tables intentionally keep their own text.)
    for (const tr of t2data.slice(10)) {
      const cells = tpl.getLogicalCells(tr);
      for (const c of cells) {
        const t = tpl.getCellText(c);
        expect(t).not.toContain('LAMP_');
        expect(t).not.toContain('{');
      }
    }
  });

  test('D — 2.2 durations 30/15/45 render + total 00:01:30 last row', () => {
    const doc = freshDoc();
    const devices = mkDevices(3, 'LAMP');
    injectAll(doc, devices, { durations: [30, 15, 45] });
    const t3 = table(doc, 4, 15);
    const rows = allTrs(t3);
    const durOf = (tr: Element) => tpl.getCellText(tpl.getLogicalCells(tr)[3]).trim();
    expect(rows.slice(1, 4).map(durOf)).toEqual(['00:00:30', '00:00:15', '00:00:45']);
    const lastCells = tpl.getLogicalCells(rows[rows.length - 1]);
    expect(tpl.getCellText(lastCells[lastCells.length - 1]).trim()).toBe('00:01:30');
  });

  test('E — 2.4 mixed O/N on cloned rows stays independent', () => {
    const doc = freshDoc();
    const devices = mkDevices(30, 'MDN');
    injectAll(doc, devices, { mixed24: true });
    const t5 = table(doc, 16, 16);
    const rows = allTrs(t5).slice(3);
    expect(rows.length).toBe(30);
    const symOf = (tr: Element, ci: number) =>
      (tpl.getLogicalCells(tr)[ci].getElementsByTagName('w:sym')[0] as Element).getAttribute('w:char');
    const first = rows[0];
    expect([symOf(first, 2), symOf(first, 3)]).toEqual(['F0FE', 'F0A8']);
    expect([symOf(first, 4), symOf(first, 5)]).toEqual(['F0A8', 'F0FE']);
    const cloned = rows[29];
    expect(tpl.getLogicalCells(cloned).length).toBe(16);
    for (let ci = 2; ci < 16; ci++) expect(symOf(cloned, ci)).toBe('F0A8');
    expect(sdtIdsUnique(doc).unique).toBe(true);
  });

  test('F — empty report: no dynamic tokens in per-device tables', () => {
    const doc = freshDoc();
    const devices = mkDevices(13, 'LAMP');
    injectAll(doc, devices);
    // Scope to the dynamic per-device tables (static 1.x sample content stays).
    const tables = [
      table(doc, 7, 14), table(doc, 4, 15), table(doc, 10, 14), table(doc, 16, 16), table(doc, 5, 14),
    ];
    const ser = new (require('@xmldom/xmldom').XMLSerializer)();
    const dynXml = tables.map(t => ser.serializeToString(t)).join('');
    for (const token of ['{Jadwal', '{Keterangan}', '{Call Duration}', '{Total Call Duration}',
      '{Last Checked', '{Wifi Usage}', '{GSM Usage}', '{>,<}', '{GAMBAR', '2025-02-20']) {
      expect(dynXml).not.toContain(token);
    }
  });

  test('G — duplicate/missing alias fails generation explicitly', () => {
    const doc = freshDoc();
    const devices = mkDevices(3, 'LAMP');
    s21.inject(doc, devices as any, []);
    const t2 = table(doc, 7, 14);
    const data = allTrs(t2).slice(1);
    tpl.setCellText(tpl.getLogicalCells(data[2])[1], tpl.getCellText(tpl.getLogicalCells(data[0])[1]));
    expect(() => tpl.verifyRenderedDevices(t2, 1, 0, devices.map(d => d.aliasRaw), '2.1')).toThrow(/mismatch.*expected 3, rendered 3.*duplicate/);
    tpl.setCellText(tpl.getLogicalCells(data[2])[1], '');
    expect(() => tpl.verifyRenderedDevices(t2, 1, 0, devices.map(d => d.aliasRaw), '2.1')).toThrow(/mismatch.*expected 3, rendered 2/);
  });

  test('H — expansion does not disturb other tables (T6 stays 11 rows)', () => {
    const doc = freshDoc();
    const devices = mkDevices(30, 'MDN');
    injectAll(doc, devices);
    s25.inject(doc, []);
    expect(allTrs(table(doc, 7, 11)).length).toBe(11);
    const t2 = table(doc, 7, 14);
    const t6 = table(doc, 7, 11);
    expect(t2).not.toBe(t6);
    expect(allTrs(t2).length).toBe(31);
  });

  test('2.5 grows beyond 10 baseline instead of truncating', () => {
    const doc = freshDoc();
    const rows = Array.from({ length: 12 }, (_, i) => ({
      date: `0${(i % 9) + 1}/09/2026`, alias: `A${i}`, location: `L${i}`,
      anomaly: `anom ${i}`, solution: `sol ${i}`, status: 'OPEN',
    }));
    s25.inject(doc, rows);
    const t6 = table(doc, 7, 11);
    expect(allTrs(t6).length).toBe(13);
    const noOf = (tr: Element) => tpl.getCellText(tpl.getLogicalCells(tr)[0]).trim();
    expect(allTrs(t6).slice(1).map(noOf)).toEqual(rows.map((_, i) => String(i + 1)));
  });

  test('KI-001: expanded T7 rows clear {GAMBAR} tokens when evidence bytes present', () => {
    const { zip } = tpl.loadZip();
    const doc = tpl.parseDocXml(tpl.getDocXml(zip));
    const devices = mkDevices(13, 'LAMP');
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR42mNk+M9Qz0AEYBxVSFUAABq7BgfIf0b4AAAAAElFTkSuQmCC',
      'base64',
    );
    s27.inject(doc, devices as any,
      devices.map(d => ({ aliasRaw: d.aliasRaw, battery: [png, null], wlan: [png, null], gsm: [png, null] })), zip);

    const t7 = table(doc, 5, 14);
    expect(allTrs(t7).length).toBe(14);
    const ser = new (require('@xmldom/xmldom').XMLSerializer)();
    const xml = ser.serializeToString(t7);
    expect(xml).not.toContain('{GAMBAR');
    // 13 devices x 3 slots = 39 embedded drawings
    expect((xml.match(/<w:drawing/g) || []).length).toBe(39);
    // geometry + numbering intact
    expect(tpl.getLogicalCells(allTrs(t7)[0]).length).toBe(5);
    const noOf = (tr: Element) => tpl.getCellText(tpl.getLogicalCells(tr)[0]).trim();
    expect(allTrs(t7).slice(1).map(noOf)).toEqual(devices.map((_, i) => String(i + 1)));
    expect(sdtIdsUnique(doc).unique).toBe(true);
  });
});

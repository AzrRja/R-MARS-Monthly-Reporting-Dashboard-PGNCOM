import { DocxTemplateService } from '../src/report-generator/docx-template.service';
import { Section21Service } from '../src/report-generator/section/section-21.service';
import { Section22Service } from '../src/report-generator/section/section-22.service';
import { Section23Service } from '../src/report-generator/section/section-23.service';
import { Section24Service } from '../src/report-generator/section/section-24.service';
import { Section25Service } from '../src/report-generator/section/section-25.service';
import { Section27Service } from '../src/report-generator/section/section-27.service';
import { XMLSerializer } from '@xmldom/xmldom';
import type { Document, Element } from '@xmldom/xmldom';

const tpl = new DocxTemplateService();

function fresh() {
  const { zip } = tpl.loadZip();
  const doc = tpl.parseDocXml(tpl.getDocXml(zip));
  return { zip, doc };
}

function tables(doc: Document): Element[] {
  return Array.from(doc.getElementsByTagName('w:tbl')) as Element[];
}

function rows(t: Element): Element[] {
  return Array.from(t.childNodes).filter((n) => (n as Element).nodeName === 'w:tr') as Element[];
}

function headerCells(t: Element): Element[] {
  return tpl.getLogicalCells(rows(t)[0]);
}

function tcOf(cell: Element): Element {
  return cell.nodeName === 'w:tc' ? cell : (cell.getElementsByTagName('w:tc')[0] as Element);
}

/** Rendered lines of a cell's first paragraph (split at w:br), whitespace-trimmed. */
function lines(cell: Element): string[] {
  const tc = tcOf(cell);
  const p = tc.getElementsByTagName('w:p')[0] as Element;
  if (!p) return [];
  const xml = new XMLSerializer().serializeToString(p);
  return xml
    .split(/<w:br\s*\/>/)
    .map((chunk) =>
      (chunk.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || [])
        .map((m) => m.replace(/<[^>]+>/g, ''))
        .join('')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>'),
    )
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function sizes(cell: Element): number[] {
  const tc = tcOf(cell);
  return Array.from(tc.getElementsByTagName('w:sz')).map((s: any) => Number(s.getAttribute('w:val')) / 2);
}

/** Allowed break offsets: after a space, before "(", after ")", camelCase seam. */
function allowedOffsets(label: string): Set<number> {
  const s = new Set<number>();
  for (let i = 1; i < label.length; i++) {
    if (label[i] === '(' || label[i - 1] === ')' || label[i - 1] === ' ' || (/[A-Z]/.test(label[i]) && /[a-z]/.test(label[i - 1]))) s.add(i);
  }
  return s;
}

describe('R-01-7 Task B/E — header wrapping and table typography', () => {
  it('every table header cell keeps its label text exactly (breaks add no characters)', () => {
    const { doc } = fresh();
    const before = tables(doc).map((t) => headerCells(t).map((c) => tpl.headerCellLabel(c)));
    tpl.normalizeAllTableHeaders(doc);
    const after = tables(doc).map((t) => headerCells(t).map((c) => tpl.headerCellLabel(c)));
    expect(after).toEqual(before);
  });

  it('no header cell breaks inside a word', () => {
    const { doc } = fresh();
    tpl.normalizeAllTableHeaders(doc);
    for (const t of tables(doc)) {
      for (const cell of headerCells(t)) {
        const label = tpl.headerCellLabel(cell);
        if (!label) continue;
        const tc = tcOf(cell);
        const p = tc.getElementsByTagName('w:p')[0] as Element;
        const xml = new XMLSerializer().serializeToString(p);
        // Text as it will be rendered, in order, with a marker per line break.
        const pieces = xml.split(/(<w:br\s*\/>)/);
        let text = '';
        const breakAt: number[] = [];
        for (const piece of pieces) {
          if (/^<w:br\s*\/>$/.test(piece)) { breakAt.push(text.length); continue; }
          text += (piece.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || [])
            .map((m) => m.replace(/<[^>]+>/g, ''))
            .join('')
            .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
        }
        expect(text).toBe(label);
        for (const b of breakAt) {
          const afterSpace = label[b - 1] === ' ';
          const beforeParen = label[b] === '(';
          const afterParen = label[b - 1] === ')';
          const camelSeam = /[a-z]/.test(label[b - 1] || '') && /[A-Z]/.test(label[b] || '');
          expect(afterSpace || beforeParen || afterParen || camelSeam).toBe(true);
        }
      }
    }
  });

  it('header font never drops below the documented 8 pt floor and never grows', () => {
    const { doc } = fresh();
    const before = tables(doc).map((t) => headerCells(t).map((c) => Math.max(...sizes(c), 10)));
    tpl.normalizeAllTableHeaders(doc);
    const after = tables(doc).map((t) => headerCells(t).map((c) => Math.min(...sizes(c))));
    after.forEach((row, ti) => row.forEach((pt, ci) => {
      expect(pt).toBeGreaterThanOrEqual(8);
      expect(pt).toBeLessThanOrEqual(before[ti][ci]);
    }));
  });

  it('formerly mid-word-split labels now wrap only at word boundaries', () => {
    const { doc } = fresh();
    tpl.normalizeAllTableHeaders(doc);
    const cells = headerCells(tpl.findTableBySignature(doc, 10, 14)!);
    // Narrow columns genuinely cannot hold a multi-word phrase, so the correct
    // output is one whole word per line — never a fragment like "Checke"/"d".
    expect(lines(cells[2])).toEqual(['Last', 'Checked', 'Battery', 'Level (%)']);
    expect(lines(cells[5])).toEqual(['Compiring', 'Usage', 'Wifi']);
    expect(lines(cells[3])).toEqual(['Wifi', 'Usage', '(MB)']);
    for (const c of cells) {
      const label = tpl.headerCellLabel(c);
      for (const line of lines(c)) expect(label.includes(line)).toBe(true);
    }
  });

  it('Task A: T4 cell 9 is the real label and carries no leftover content control', () => {
    const { doc } = fresh();
    const s23 = new Section23Service(tpl);
    s23.inject(doc, [{ aliasRaw: '(REG 1) LAMP_DEV1' }], []);
    const cell = headerCells(tpl.findTableBySignature(doc, 10, 14)!)[9];
    expect(tpl.headerCellLabel(cell)).toBe('GSM 80% dari Maximum Quota (GB)');
    const tc = tcOf(cell);
    expect(tc.getElementsByTagName('w:sdt').length).toBe(0);
    expect(tc.getElementsByTagName('w:p').length).toBe(1);
    expect(lines(cell)).toEqual(['GSM 80%', 'dari', 'Maximum', 'Quota (GB)']);
  });

  it('Section 2.1 header typo "Jawal" is corrected to "Jadwal"', () => {
    const { doc } = fresh();
    const s21 = new Section21Service(tpl);
    s21.inject(doc, [{ aliasRaw: '(REG 1) LAMP_DEV1' }], []);
    const cells = headerCells(tpl.findTableBySignature(doc, 7, 14)!);
    expect(tpl.headerCellLabel(cells[6])).toBe('Jadwal Rencana Periode Berikutnya');
    expect(tpl.headerCellLabel(cells[2])).toBe('Jadwal Rencana Periode Berjalan');
  });

  it('Task E: all table runs use Aptos, including T7 which inherited Times New Roman', () => {    const { doc } = fresh();
    tpl.applyTableTypography(doc);
    for (const t of tables(doc)) {
      for (const r of Array.from(t.getElementsByTagName('w:r')) as Element[]) {
        const f = r.getElementsByTagName('w:rFonts')[0] as Element | undefined;
        expect(f).toBeDefined();
        expect(f!.getAttribute('w:ascii')).toBe('Aptos');
        expect(f!.getAttribute('w:hAnsi')).toBe('Aptos');
        expect(f!.getAttribute('w:asciiTheme')).toBeFalsy();
      }
    }
  });

  it('table geometry is untouched by header normalisation and typography', () => {
    const { doc: a } = fresh();
    const gridA = tables(a).map((t) => tpl.gridWidths(t).join(','));
    const { doc: b } = fresh();
    tpl.normalizeAllTableHeaders(b);
    tpl.applyTableTypography(b);
    const gridB = tables(b).map((t) => tpl.gridWidths(t).join(','));
    expect(gridB).toEqual(gridA);
  });

  it('is idempotent: a second pass changes no header text, line count or size', () => {
    const { doc } = fresh();
    tpl.normalizeAllTableHeaders(doc);
    const snap = () => tables(doc).map((t) => headerCells(t).map((c) => ({ l: lines(c), s: sizes(c) })));
    const first = snap();
    tpl.normalizeAllTableHeaders(doc);
    expect(snap()).toEqual(first);
  });
});

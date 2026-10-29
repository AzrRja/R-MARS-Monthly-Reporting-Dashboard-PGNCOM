import { DocxTemplateService } from '../src/report-generator/docx-template.service';
import { Section25Service } from '../src/report-generator/section/section-25.service';
import type { Document, Element } from '@xmldom/xmldom';

const tpl = new DocxTemplateService();
const s25 = new Section25Service(tpl);

function fresh() {
  const { zip } = tpl.loadZip();
  const doc = tpl.parseDocXml(tpl.getDocXml(zip));
  return { zip, doc };
}

function t6(doc: Document): Element {
  const t = tpl.findTableBySignature(doc, 7, 11);
  if (!t) throw new Error('T6 not found');
  return t;
}

function dataTrs(t: Element): Element[] {
  const trs = Array.from(t.childNodes).filter((n) => (n as Element).nodeName === 'w:tr') as Element[];
  return trs.slice(1);
}

function cellText(cell: Element): string {
  const tc = cell.nodeName === 'w:sdt' ? (cell.getElementsByTagName('w:tc')[0] as Element) : cell;
  if (!tc) return '';
  return Array.from(tc.getElementsByTagName('w:t')).map((n: any) => n.textContent || '').join('');
}

function numPrCount(cell: Element): number {
  const tc = cell.nodeName === 'w:sdt' ? (cell.getElementsByTagName('w:tc')[0] as Element) : cell;
  if (!tc) return 0;
  return tc.getElementsByTagName('w:numPr').length;
}

function row(index: number, over: Record<string, string | null> = {}) {
  return {
    date: '2026-07-05',
    alias: `(REG 1) LAMP_DEV${index}`,
    location: 'Lampung',
    anomaly: null,
    solution: null,
    status: null,
    ...over,
  };
}

describe('R-01-2 — Section 2.5 corrective row numbering (no duplicated 1.1)', () => {
  it('multi-row: numbers exactly 1,2,3 with native w:numPr stripped', () => {
    const { doc } = fresh();
    s25.inject(doc, [row(0), row(1), row(2)]);
    const trs = dataTrs(t6(doc));
    const n0 = tpl.getLogicalCells(trs[0]);
    const n1 = tpl.getLogicalCells(trs[1]);
    const n2 = tpl.getLogicalCells(trs[2]);
    expect(cellText(n0[0]).trim()).toBe('1');
    expect(cellText(n1[0]).trim()).toBe('2');
    expect(cellText(n2[0]).trim()).toBe('3');
    // Native list numbering must be gone so Word cannot render "1." alongside "1".
    expect(numPrCount(n0[0])).toBe(0);
    expect(numPrCount(n1[0])).toBe(0);
    expect(numPrCount(n2[0])).toBe(0);
  });

  it('single-row: number is 1 with no native numbering', () => {
    const { doc } = fresh();
    s25.inject(doc, [row(0)]);
    const cells = tpl.getLogicalCells(dataTrs(t6(doc))[0]);
    expect(cellText(cells[0]).trim()).toBe('1');
    expect(numPrCount(cells[0])).toBe(0);
  });

  it('empty: no rows injected, no crash, no numbering added', () => {
    const { doc } = fresh();
    expect(() => s25.inject(doc, [])).not.toThrow();
    // Template baseline rows exist but col0 must not gain injected numbers.
    const trs = dataTrs(t6(doc));
    expect(trs.length).toBeGreaterThan(0);
    for (const tr of trs.slice(0, 3)) {
      const cells = tpl.getLogicalCells(tr);
      // No injected "1"-style text and still no native list numbering.
      expect(cellText(cells[0]).trim()).toBe('');
      expect(numPrCount(cells[0])).toBe(0);
    }
  });

  it('template T6 col0 rows carry native w:numPr numId=22 before injection (baseline proof)', () => {
    const { doc } = fresh();
    const trs = dataTrs(t6(doc));
    // At least one baseline data row still carries a native numPr in the raw template.
    const withNum = trs.filter((tr) => numPrCount(tpl.getLogicalCells(tr)[0]) > 0);
    expect(withNum.length).toBeGreaterThan(0);
    // After injection of the same number of rows, all are stripped.
    s25.inject(doc, trs.map((_, i) => row(i)));
    const after = dataTrs(t6(doc)).slice(0, trs.length);
    for (const tr of after) {
      expect(numPrCount(tpl.getLogicalCells(tr)[0])).toBe(0);
    }
  });

  it('row order and source values are preserved', () => {
    const { doc } = fresh();
    s25.inject(doc, [
      row(0, { alias: 'ALPHA', anomaly: 'A1' }),
      row(1, { alias: 'BETA', anomaly: 'B1' }),
    ]);
    const trs = dataTrs(t6(doc));
    const c0 = tpl.getLogicalCells(trs[0]);
    const c1 = tpl.getLogicalCells(trs[1]);
    expect(cellText(c0[2]).trim()).toBe('ALPHA');
    expect(cellText(c0[4]).trim()).toBe('A1');
    expect(cellText(c1[2]).trim()).toBe('BETA');
    expect(cellText(c1[4]).trim()).toBe('B1');
  });

  it('surplus template rows (fewer user rows than baseline) have no phantom numbering or text', () => {
    const { doc } = fresh();
    s25.inject(doc, [row(0)]);
    const trs = dataTrs(t6(doc));
    expect(trs.length).toBeGreaterThan(1);
    // Row 0 is filled and numbered; every surplus row must be blank + numPr-free.
    const first = tpl.getLogicalCells(trs[0]);
    expect(cellText(first[0]).trim()).toBe('1');
    expect(numPrCount(first[0])).toBe(0);
    for (const tr of trs.slice(1)) {
      const cells = tpl.getLogicalCells(tr);
      expect(numPrCount(cells[0])).toBe(0);
      expect(cellText(cells[0]).trim()).toBe('');
      expect(cellText(cells[2]).trim()).toBe('');
    }
  });
});

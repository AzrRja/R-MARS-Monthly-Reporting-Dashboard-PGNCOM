import { DocxTemplateService } from '../src/report-generator/docx-template.service';
import { Section23Service } from '../src/report-generator/section/section-23.service';
import { XMLSerializer } from '@xmldom/xmldom';
import type { Document, Element } from '@xmldom/xmldom';

const tpl = new DocxTemplateService();
const s23 = new Section23Service(tpl);

function fresh() {
  const { zip } = tpl.loadZip();
  const doc = tpl.parseDocXml(tpl.getDocXml(zip));
  return { zip, doc };
}

function t4(doc: Document): Element {
  const t = tpl.findTableBySignature(doc, 10, 14);
  if (!t) throw new Error('T4 not found');
  return t;
}

function trs(t: Element): Element[] {
  return Array.from(t.childNodes).filter((n) => (n as Element).nodeName === 'w:tr') as Element[];
}

function headerCells(doc: Document): Element[] {
  return tpl.getLogicalCells(trs(t4(doc))[0]);
}

function cellText(cell: Element): string {
  const tc = cell.nodeName === 'w:sdt' ? (cell.getElementsByTagName('w:tc')[0] as Element) : cell;
  if (!tc) return '';
  return Array.from(tc.getElementsByTagName('w:t')).map((n: any) => n.textContent || '').join('');
}

function cellParagraphCount(cell: Element): number {
  const tc = cell.nodeName === 'w:sdt' ? (cell.getElementsByTagName('w:tc')[0] as Element) : cell;
  return tc ? tc.getElementsByTagName('w:p').length : 0;
}

function gridCols(doc: Document): number[] {
  const t = t4(doc);
  return Array.from(t.getElementsByTagName('w:gridCol')).map((g: any) => Number(g.getAttribute('w:w')));
}

function tcWidths(doc: Document): string[] {
  const t = t4(doc);
  return Array.from(t.getElementsByTagName('w:tcW')).map((w: any) => w.getAttribute('w:w'));
}

const EXPECTED_LABELS = [
  'No.',
  'Alias',
  'Last Checked Battery Level (%)',
  'Wifi Usage (MB)',
  'Wifi Usage (MB) P-1',
  'Compiring Usage Wifi',
  'GSM Usage (MB)',
  'GSM Usage (MB) P-1',
  'Compiring Usage GSM',
  'GSM 80% dari Maximum Quota (GB)',
];

function device(n: number) {
  return {
    id: `rd${n}`,
    aliasRaw: `(REG 1) LAMP_DEV${n}`,
    subscribeNumberRaw: String(100 + n).padStart(7, '0'),
  };
}

describe('R-01-1 — Section 2.3 T4 header conservative normalisation', () => {
  it('joins split header paragraphs into one line per cell (no stacked "(MB)")', () => {
    const { doc } = fresh();
    // Capture pre-state geometry before injection.
    for (const c of headerCells(doc)) {
      // Some template header cells have 2 paragraphs (layout artifact).
    }
    s23.inject(doc, [device(1), device(2)], [
      { aliasRaw: '(REG 1) LAMP_DEV1', lastCheckedRaw: '2026-07-05', batteryLevelRaw: '88', wifiCurrentRaw: '100', wifiPrevRaw: '90', wifiComparisonRaw: '>', gsmCurrentRaw: '50', gsmPrevRaw: '60', gsmComparisonRaw: '<', gsm80PctRaw: 'N' },
    ]);
    const cells = headerCells(doc);
    expect(cells.length).toBe(10);
    for (const c of cells) {
      expect(cellParagraphCount(c)).toBe(1);
    }
  });

  it('preserves every header label verbatim (no removed/renamed characters)', () => {
    const { doc } = fresh();
    s23.inject(doc, [device(1)], []);
    const texts = headerCells(doc).map((c) => cellText(c).replace(/\s+/g, ' ').trim());
    expect(texts).toEqual(EXPECTED_LABELS);
  });

  it('no meaningful slash or character is dropped (baseline had no slash)', () => {
    const { doc } = fresh();
    s23.inject(doc, [device(1)], []);
    const joined = headerCells(doc).map((c) => cellText(c)).join(' ');
    expect(joined).not.toContain('/');
    // Percentage sign and parentheses retained.
    expect(joined).toContain('(%)');
    expect(joined).toContain('(MB)');
    expect(joined).toContain('80%');
  });

  it('centered alignment preserved on all header cells', () => {
    const { doc } = fresh();
    s23.inject(doc, [device(1)], []);
    for (const c of headerCells(doc)) {
      const tc = c.nodeName === 'w:sdt' ? (c.getElementsByTagName('w:tc')[0] as Element) : c;
      const jc = tc.getElementsByTagName('w:jc')[0];
      expect(jc).toBeDefined();
      expect(jc.getAttribute('w:val')).toBe('center');
    }
  });

  it('table geometry is unchanged: tblGrid columns and tcW widths identical', () => {
    const { doc: before } = fresh();
    const gridBefore = gridCols(before);
    const tcwBefore = tcWidths(before);

    const { doc: after } = fresh();
    s23.inject(after, [device(1), device(2)], []);
    const gridAfter = gridCols(after);
    const tcwAfter = tcWidths(after);

    expect(gridBefore.length).toBe(10);
    expect(gridAfter).toEqual(gridBefore);
    expect(tcwAfter).toEqual(tcwBefore);
  });

  it('data rows and col0 numbering remain unaffected by header normalisation', () => {
    const { doc } = fresh();
    s23.inject(doc, [device(1), device(2)], []);
    const dataRows = trs(t4(doc)).slice(1);
    const c0 = tpl.getLogicalCells(dataRows[0]);
    const c1 = tpl.getLogicalCells(dataRows[1]);
    expect(cellText(c0[0]).trim()).toBe('1');
    expect(cellText(c1[0]).trim()).toBe('2');
    // col0 native numbering stripped (isNumberCell) for data rows.
    const tc0 = c0[0].nodeName === 'w:sdt' ? (c0[0].getElementsByTagName('w:tc')[0] as Element) : c0[0];
    expect(tc0.getElementsByTagName('w:numPr').length).toBe(0);
    expect(cellText(c0[1]).trim()).toBe('(REG 1) LAMP_DEV1');
  });

  it('header cell tcPr (widths/borders/shading) untouched by normalisation', () => {
    const { doc: before } = fresh();
    const tcPrBefore = headerCells(before).map((c) => {
      const tc = c.nodeName === 'w:sdt' ? (c.getElementsByTagName('w:tc')[0] as Element) : c;
      return new XMLSerializer().serializeToString(tc.getElementsByTagName('w:tcPr')[0]);
    });
    const { doc: after } = fresh();
    s23.inject(after, [device(1)], []);
    const tcPrAfter = headerCells(after).map((c) => {
      const tc = c.nodeName === 'w:sdt' ? (c.getElementsByTagName('w:tc')[0] as Element) : c;
      return new XMLSerializer().serializeToString(tc.getElementsByTagName('w:tcPr')[0]);
    });
    expect(tcPrAfter).toEqual(tcPrBefore);
  });
});

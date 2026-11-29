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
      { aliasRaw: '(REG 1) LAMP_DEV1', batteryLevelRaw: '88', wifiCurrentRaw: '100', wifiPrevRaw: '90', wifiComparisonRaw: '>', gsmCurrentRaw: '50', gsmPrevRaw: '60', gsmComparisonRaw: '<', gsm80PctRaw: 'N' },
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
    const geomBefore = headerCells(before).map((c) => {
      const tc = c.nodeName === 'w:sdt' ? (c.getElementsByTagName('w:tc')[0] as Element) : c;
      const tcPr = tc.getElementsByTagName('w:tcPr')[0];
      return {
        tcW: tcPr?.getElementsByTagName('w:tcW')[0]?.getAttribute('w:w'),
        shd: tcPr?.getElementsByTagName('w:shd')[0]?.getAttribute('w:val'),
        borders: tcPr?.getElementsByTagName('w:tcBorders')[0]?.getAttribute('w:val'),
      };
    });
    const { doc: after } = fresh();
    s23.inject(after, [device(1)], []);
    const geomAfter = headerCells(after).map((c) => {
      const tc = c.nodeName === 'w:sdt' ? (c.getElementsByTagName('w:tc')[0] as Element) : c;
      const tcPr = tc.getElementsByTagName('w:tcPr')[0];
      return {
        tcW: tcPr?.getElementsByTagName('w:tcW')[0]?.getAttribute('w:w'),
        shd: tcPr?.getElementsByTagName('w:shd')[0]?.getAttribute('w:val'),
        borders: tcPr?.getElementsByTagName('w:tcBorders')[0]?.getAttribute('w:val'),
      };
    });
    expect(geomAfter).toEqual(geomBefore);
  });
});

function dataRows(doc: Document): Element[] {
  return trs(t4(doc)).slice(1) as Element[];
}

function dataCellTexts(doc: Document, rowIdx: number): string[] {
  return tpl.getLogicalCells(dataRows(doc)[rowIdx]).map((c) => cellText(c).trim());
}

describe('Section 2.3 value-column alignment (Last Checked removed)', () => {
  // Regression: T4 has exactly 10 columns and ONE conflated
  // "Last Checked Battery Level (%)" column. COLS used to carry 9 entries and
  // write into cells[2..10], which shifted every value one column left (the
  // battery percentage landed under "Wifi Usage (MB)") and silently dropped
  // gsm80PctRaw into a non-existent 11th cell. Battery values must render in
  // the battery column and a date must never appear in Section 2.3.
  const ROW = {
    aliasRaw: '(REG 1) LAMP_DEV1',
    batteryLevelRaw: '85',
    wifiCurrentRaw: '308',
    wifiPrevRaw: '37.85',
    wifiComparisonRaw: '>',
    gsmCurrentRaw: '0.24',
    gsmPrevRaw: '150',
    gsmComparisonRaw: '<',
    gsm80PctRaw: 'O',
  };

  it('maps each value to its own header column (no off-by-one shift)', () => {
    const { doc } = fresh();
    s23.inject(doc, [device(1)], [ROW]);
    const texts = dataCellTexts(doc, 0);
    // cells[0]=No, cells[1]=Alias, cells[2..9]=the 8 value columns.
    expect(texts.length).toBe(10);
    expect(texts[0]).toBe('1');
    expect(texts[1]).toBe('(REG 1) LAMP_DEV1');
    expect(texts[2]).toBe('85');       // Last Checked Battery Level (%)
    expect(texts[3]).toBe('308');      // Wifi Usage (MB)
    expect(texts[4]).toBe('37.85');    // Wifi Usage (MB) P-1
    expect(texts[5]).toBe('>');        // Compiring Usage Wifi
    expect(texts[6]).toBe('0.24');     // GSM Usage (MB)
    expect(texts[7]).toBe('150');      // GSM Usage (MB) P-1
    expect(texts[8]).toBe('<');        // Compiring Usage GSM
    expect(texts[9]).toBe('O');        // GSM 80% dari Maximum Quota (GB)
  });

  it('renders the entered battery percentage verbatim (85 and 65)', () => {
    for (const value of ['85', '65']) {
      const { doc } = fresh();
      s23.inject(doc, [device(1)], [{ ...ROW, batteryLevelRaw: value }]);
      expect(dataCellTexts(doc, 0)[2]).toBe(value);
    }
  });

  it('never writes a date into Section 2.3', () => {
    const { doc } = fresh();
    s23.inject(doc, [device(1)], [ROW]);
    for (const row of dataRows(doc)) {
      for (const c of tpl.getLogicalCells(row)) {
        expect(cellText(c)).not.toMatch(/\d{4}-\d{2}-\d{2}/);
      }
    }
  });

  it('does not overwrite battery with another field value', () => {
    const { doc } = fresh();
    // Distinct sentinel per column: any shift is visible immediately.
    s23.inject(doc, [device(1)], [{
      ...ROW,
      batteryLevelRaw: '11', wifiCurrentRaw: '22', wifiPrevRaw: '33',
      gsmCurrentRaw: '44', gsmPrevRaw: '55',
    }]);
    const texts = dataCellTexts(doc, 0);
    expect(texts[2]).toBe('11');
    expect(texts[3]).toBe('22');
    expect(texts[4]).toBe('33');
    expect(texts[6]).toBe('44');
    expect(texts[7]).toBe('55');
  });

  it('clears the battery column when no value is supplied (no leftover token)', () => {
    const { doc } = fresh();
    s23.inject(doc, [device(1)], [{ ...ROW, batteryLevelRaw: null }]);
    expect(dataCellTexts(doc, 0)[2]).toBe('');
  });
});

// @ts-nocheck
import * as fs from 'fs';
import * as crypto from 'crypto';
import PizZip from 'pizzip';
import { DOMParser } from '@xmldom/xmldom';

const TEMPLATE_PATH = 'C:/R-MARS/new template/MONTHLY REPORT Template.docx';
const GENERATED_PATH = 'C:/R-MARS/generated/R-MARS_REGION-I_LAMPUNG_21-Agu-2026_20-Sep-2026_v2.docx';

function hashFile(p: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function loadDocXml(zip: PizZip): string {
  const f = zip.file('word/document.xml');
  if (!f) throw new Error('document.xml missing');
  return f.asText();
}

describe('Plan J — DOCX Template Fidelity', () => {
  let tplHash: string;
  let genHash: string;
  let tplDocXml: string;
  let genDocXml: string;
  let tplDoc: Document;
  let genDoc: Document;

  beforeAll(() => {
    expect(fs.existsSync(TEMPLATE_PATH)).toBe(true);
    expect(fs.existsSync(GENERATED_PATH)).toBe(true);
    tplHash = hashFile(TEMPLATE_PATH);
    genHash = hashFile(GENERATED_PATH);
    const tplZip = new PizZip(fs.readFileSync(TEMPLATE_PATH));
    const genZip = new PizZip(fs.readFileSync(GENERATED_PATH));
    tplDocXml = loadDocXml(tplZip);
    genDocXml = loadDocXml(genZip);
    tplDoc = new DOMParser().parseFromString(tplDocXml, 'text/xml') as unknown as Document;
    genDoc = new DOMParser().parseFromString(genDocXml, 'text/xml') as unknown as Document;
  });

  it('generated DOCX exists', () => {
    expect(fs.existsSync(GENERATED_PATH)).toBe(true);
  });

  it('generated DOCX opens as ZIP', () => {
    expect(() => new PizZip(fs.readFileSync(GENERATED_PATH))).not.toThrow();
  });

  it('document.xml exists', () => {
    expect(genDocXml.length).toBeGreaterThan(1000);
  });

  it('table count unchanged (8)', () => {
    const tpl = (tplDocXml.match(/<w:tbl\b/g) || []).length;
    const gen = (genDocXml.match(/<w:tbl\b/g) || []).length;
    expect(tpl).toBe(8);
    expect(gen).toBe(8);
  });

  it('section count unchanged (5)', () => {
    const tpl = (tplDocXml.match(/<w:sectPr\b/g) || []).length;
    const gen = (genDocXml.match(/<w:sectPr\b/g) || []).length;
    expect(tpl).toBe(5);
    expect(gen).toBe(5);
  });

  it('T5 structure unchanged — 16 physical columns', () => {
    const tplT5 = Array.from(tplDoc.getElementsByTagName('w:tbl')).find(t => {
      const g = (t as Element).getElementsByTagName('w:tblGrid')[0];
      return g && g.getElementsByTagName('w:gridCol').length === 16;
    }) as Element;
    const genT5 = Array.from(genDoc.getElementsByTagName('w:tbl')).find(t => {
      const g = (t as Element).getElementsByTagName('w:tblGrid')[0];
      return g && g.getElementsByTagName('w:gridCol').length === 16;
    }) as Element;
    expect(tplT5).toBeDefined();
    expect(genT5).toBeDefined();
    const tplGrid = tplT5.getElementsByTagName('w:tblGrid')[0];
    const genGrid = genT5.getElementsByTagName('w:tblGrid')[0];
    expect(tplGrid.getElementsByTagName('w:gridCol').length).toBe(16);
    expect(genGrid.getElementsByTagName('w:gridCol').length).toBe(16);
  });

  it('T5 logical columns = 16 (data rows)', () => {
    const genT5 = Array.from(genDoc.getElementsByTagName('w:tbl')).find(t => {
      const g = (t as Element).getElementsByTagName('w:tblGrid')[0];
      return g && g.getElementsByTagName('w:gridCol').length === 16;
    }) as Element;
    const trs = Array.from(genT5.childNodes).filter(n => (n as Element).nodeName === 'w:tr') as Element[];
    const dataRows = trs.slice(3);
    expect(dataRows.length).toBe(13);
    for (const tr of dataRows) {
      const logical = Array.from(tr.childNodes).filter(n => (n as Element).nodeName === 'w:tc' || (n as Element).nodeName === 'w:sdt');
      expect(logical.length).toBe(16);
    }
  });

  it('gridSpan unchanged', () => {
    const tpl = (tplDocXml.match(/w:gridSpan[^>]*w:val="(\d+)"/g) || []).join(',');
    const gen = (genDocXml.match(/w:gridSpan[^>]*w:val="(\d+)"/g) || []).join(',');
    expect(gen).toBe(tpl);
  });

  it('vMerge unchanged', () => {
    const tpl = (tplDocXml.match(/<w:vMerge/g) || []).length;
    const gen = (genDocXml.match(/<w:vMerge/g) || []).length;
    expect(gen).toBe(tpl);
  });

  it('tblGrid unchanged', () => {
    const tpl = [...tplDocXml.matchAll(/<w:tblGrid>([\s\S]*?)<\/w:tblGrid>/g)].map(m => m[0]).join('|');
    const gen = [...genDocXml.matchAll(/<w:tblGrid>([\s\S]*?)<\/w:tblGrid>/g)].map(m => m[0]).join('|');
    expect(gen).toBe(tpl);
  });

  it('tcW unchanged', () => {
    const tpl = (tplDocXml.match(/w:tcW[^>]*w:w="[^"]+"/g) || []).length;
    const gen = (genDocXml.match(/w:tcW[^>]*w:w="[^"]+"/g) || []).length;
    expect(gen).toBe(tpl);
  });

  it('0000175 absent', () => {
    expect(genDocXml.includes('0000175')).toBe(false);
  });

  it('Jawal preserved', () => {
    expect(genDocXml.includes('Jawal Rencana Periode Berikutnya')).toBe(true);
  });

  it('Compiring preserved', () => {
    expect(genDocXml.includes('Compiring Usage Wifi')).toBe(true);
  });

  it('O/N preserved (>=7 each)', () => {
    const o = (genDocXml.match(/>O<\/w:t>/g) || []).length;
    const n = (genDocXml.match(/>N<\/w:t>/g) || []).length;
    expect(o).toBeGreaterThanOrEqual(7);
    expect(n).toBeGreaterThanOrEqual(7);
  });

  it('no fake evidence files (ReportDevice groupingChannelRaw still null in DB snapshot)', async () => {
    // In safe subset evidences are empty — generated T7 cells are empty, not fake object_key
    // Check T7 data rows have empty evidence cells (no fabricated image key)
    const genT7 = Array.from(genDoc.getElementsByTagName('w:tbl')).find(t => {
      const g = (t as Element).getElementsByTagName('w:tblGrid')[0];
      return g && g.getElementsByTagName('w:gridCol').length === 5;
    }) as Element;
    expect(genT7).toBeDefined();
    const trs = Array.from(genT7.childNodes).filter(n => (n as Element).nodeName === 'w:tr') as Element[];
    const dataRows = trs.slice(1);
    expect(dataRows.length).toBe(13);
    // evidence cells C2/C3/C4 should be empty strings (no fake)
    for (const tr of dataRows.slice(0, 3)) {
      const cells = Array.from(tr.childNodes).filter(n => (n as Element).nodeName === 'w:tc' || (n as Element).nodeName === 'w:sdt') as Element[];
      const getText = (el: Element) => {
        const tc = el.nodeName === 'w:sdt' ? (Array.from(el.childNodes).find(n => (n as Element).nodeName === 'w:sdtContent') as Element)?.getElementsByTagName('w:tc')[0] as Element : el as Element;
        if (!tc) return '';
        return Array.from(tc.getElementsByTagName('w:t')).map(n => n.textContent || '').join('');
      };
      expect(getText(cells[2]).trim()).toBe('');
      expect(getText(cells[3]).trim()).toBe('');
      expect(getText(cells[4]).trim()).toBe('');
    }
  });

  it('original template file hash unchanged', () => {
    const currentTplHash = hashFile(TEMPLATE_PATH);
    expect(currentTplHash).toBe(tplHash);
    expect(currentTplHash).toBe('8a76677307d81901f1417dba051f845bd3ab7d0923f13c7db555d91f56437d8c');
  });

  it('setCellText unwraps SDT, strips PlaceholderText style, and enforces solid black text', () => {
    const { DocxTemplateService } = require('../src/report-generator/docx-template.service');
    const svc = new DocxTemplateService();
    const doc = new DOMParser().parseFromString('<w:tr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:sdt><w:sdtPr><w:placeholder/></w:sdtPr><w:sdtContent><w:tc><w:p><w:r><w:rPr><w:rStyle w:val="PlaceholderText"/></w:rPr><w:t>Click or tap</w:t></w:r></w:p></w:tc></w:sdtContent></w:sdt></w:tr>', 'text/xml');
    const tr = doc.documentElement;
    const sdt = tr.firstChild as Element;
    svc.setCellText(sdt, '300.2');

    // SDT should be replaced by tc under tr
    const tc = tr.firstChild as Element;
    expect(tc.nodeName).toBe('w:tc');
    const rPr = tc.getElementsByTagName('w:rPr')[0];
    expect(rPr).toBeDefined();
    expect(rPr.getElementsByTagName('w:rStyle').length).toBe(0);
    const color = rPr.getElementsByTagName('w:color')[0];
    expect(color).toBeDefined();
    expect(color.getAttribute('w:val')).toBe('000000');
    expect(tc.getElementsByTagName('w:t')[0].textContent).toBe('300.2');
  });

  it('generated hash different from source', () => {
    expect(genHash).not.toBe(tplHash);
  });
});

import { Injectable } from '@nestjs/common';
import { XMLSerializer } from '@xmldom/xmldom';
import type { Document, Element, Node as XmlNode } from '@xmldom/xmldom';
import { DocxTemplateService } from '../docx-template.service';

export type StructCheck = { id: string; expected: string; actual: string; pass: boolean };

@Injectable()
export class DocxStructureValidator {
  constructor(private readonly tpl: DocxTemplateService) {}

  validate(doc: Document): { passed: boolean; checks: StructCheck[] } {
    const checks: StructCheck[] = [];
    const tbls = Array.from(doc.getElementsByTagName('w:tbl')) as Element[];
    const add = (id: string, pass: boolean, expected: string, actual: string) => checks.push({ id, expected, actual, pass });

    add('tblCount', tbls.length === 8, '8', String(tbls.length));
    const sectCount = doc.getElementsByTagName('w:sectPr').length;
    add('sectCount', sectCount === 5, '5', String(sectCount));
    const pbCount = Array.from(doc.getElementsByTagName('w:br')).filter(e => e.getAttribute('w:type') === 'page').length;
    add('pageBreaks', pbCount === 5, '5', String(pbCount));

    // T.7.1: per-device tables legitimately GROW beyond baseline after row
    // expansion (MEDAN 30). Grid columns stay exact; row counts are >= baseline.
    const trCount = (t: Element): number => {
      const trs = Array.from(t.childNodes).filter(n => (n as Element).nodeName === 'w:tr');
      return trs.length || t.getElementsByTagName('w:tr').length;
    };
    const byGrid = (gridCols: number, minRows: number, exact: boolean) => {
      const cands = this.tpl.findTablesByGridCols(doc, gridCols);
      const hit = cands.find(t => exact ? trCount(t) === minRows : trCount(t) >= minRows);
      return !!hit;
    };
    add('T2 7x14+', byGrid(7, 14, false), 'gridCols7 rows>=14', byGrid(7,14,false) ? 'found' : 'missing');
    add('T3 4x15+', byGrid(4, 15, false), 'gridCols4 rows>=15', byGrid(4,15,false) ? 'found' : 'missing');
    add('T4 10x14+', byGrid(10, 14, false), 'gridCols10 rows>=14', byGrid(10,14,false) ? 'found' : 'missing');
    add('T5 16x16+', byGrid(16, 16, false), 'gridCols16 rows>=16', byGrid(16,16,false) ? 'found' : 'missing');
    add('T6 7x11+', byGrid(7, 11, false), 'gridCols7 rows>=11', byGrid(7,11,false) ? 'found' : 'missing');
    add('T7 5x14+', byGrid(5, 14, false), 'gridCols5 rows>=14', byGrid(5,14,false) ? 'found' : 'missing');

    const t5 = this.tpl.findTableBySignature(doc, 16, 16);
    if (t5) {
      const grid = t5.getElementsByTagName('w:tblGrid')[0];
      const cols = grid ? grid.getElementsByTagName('w:gridCol').length : 0;
      add('T5 gridCols', cols === 16, '16', String(cols));
      const trs = Array.from(t5.childNodes).filter(n => (n as Element).nodeName === 'w:tr') as Element[];
      const r0 = trs[0];
      if (r0) {
        const tcs = this.tpl.getLogicalCells(r0);
        const gs = tcs.map(c => {
          let tc: Element | null = null;
          if (c.nodeName === 'w:sdt') {
            const content = Array.from(c.childNodes).find(n => (n as Element).nodeName === 'w:sdtContent') as Element;
            if (content) tc = content.getElementsByTagName('w:tc')[0] as Element;
          } else tc = c as Element;
          const pr = tc?.getElementsByTagName('w:tcPr')[0];
          const gsEl = pr?.getElementsByTagName('w:gridSpan')[0];
          return gsEl?.getAttribute('w:val') || '1';
        });
        add('T5 R0 gridSpan', gs.join(',') === '1,1,4,8,2', '1,1,4,8,2', gs.join(','));
      }
      const dataRows = trs.slice(3);
      add('T5 dataRows', dataRows.length >= 13, '>=13', String(dataRows.length));
      for (const tr of dataRows) {
        const cells = this.tpl.getLogicalCells(tr);
        add(`T5 row ${trs.indexOf(tr)} cols`, cells.length === 16, '16', String(cells.length));
      }
    } else {
      add('T5 exists', false, 'found', 'missing');
    }

    // T.7.1: 2.2 must keep exactly one Total row as the LAST table row
    // (expansion inserts clones BEFORE it, never clones it).
    const t3 = this.tpl.findTableBySignature(doc, 4, 15);
    if (t3) {
      const allT3 = Array.from(t3.childNodes).filter(n => (n as Element).nodeName === 'w:tr') as Element[];
      const last = allT3[allT3.length - 1];
      const lastTxt = last ? Array.from(last.getElementsByTagName('w:t')).map(n => n.textContent || '').join('') : '';
      add('T3 total last', /Total/.test(lastTxt), 'last row contains Total', lastTxt.slice(0, 40) || 'empty');
    } else {
      add('T3 exists', false, 'found', 'missing');
    }

    // T.7.1: cloned SDTs must not create duplicate w:id content-control ids.
    const allIds = Array.from(doc.getElementsByTagName('w:id')).map(e => (e as Element).getAttribute('w:val') || '');
    const dupIds = allIds.filter((v, i) => allIds.indexOf(v) !== i);
    add('SDT ids unique', dupIds.length === 0, 'no duplicates', dupIds.length === 0 ? `unique ${allIds.length}` : `dup ${dupIds.slice(0, 3).join(',')}`);

    // Boundary: the generator hands us an @xmldom/xmldom Document, while this
    // public signature intentionally stays lib.dom `Document` for callers. The
    // two implementations overlap on everything used here, so the only cast is
    // at the serializer itself.
    const docXml = new XMLSerializer().serializeToString(doc as unknown as XmlNode);
    // R-01-7: header reflow inserts <w:br/> inside some labels, so raw XML
    // substring checks are invalid — compare on tag-stripped text instead.
    const docText = docXml
      .replace(/<w:br\s*\/>/g, '')
      .replace(/<w:tab\s*\/>/g, ' ')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
    add('no 0000175', !docXml.includes('0000175'), 'absent', docXml.includes('0000175') ? 'present' : 'absent');
    add('Jadwal preserved', docText.includes('Jadwal Rencana Periode Berikutnya'), 'present', docText.includes('Jadwal Rencana Periode Berikutnya') ? 'present' : 'missing');
    add('Compiring preserved', docText.includes('Compiring Usage Wifi'), 'present', docText.includes('Compiring Usage Wifi') ? 'present' : 'missing');
    const onCount = (docXml.match(/>O<\/w:t>/g) || []).length;
    const nCount = (docXml.match(/>N<\/w:t>/g) || []).length;
    add('O/N present', onCount >= 7 && nCount >= 7, '>=7 each', `O=${onCount} N=${nCount}`);

    const passed = checks.every(c => c.pass);
    return { passed, checks };
  }
}

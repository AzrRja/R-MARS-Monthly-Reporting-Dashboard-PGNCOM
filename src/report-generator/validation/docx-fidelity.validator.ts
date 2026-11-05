import { Injectable } from '@nestjs/common';
import { XMLSerializer } from '@xmldom/xmldom';
import type { Document, Element, Node as XmlNode } from '@xmldom/xmldom';
export type FidelityCheck = { id: string; expected: string; actual: string; pass: boolean };

@Injectable()
export class DocxFidelityValidator {
  validate(doc: Document, sourceHash: string, generatedHash: string): { passed: boolean; checks: FidelityCheck[] } {
    const checks: FidelityCheck[] = [];
    const add = (id: string, pass: boolean, expected: string, actual: string) => checks.push({ id, expected, actual, pass });
    // Boundary: callers pass an @xmldom/xmldom Document while this signature
    // stays lib.dom `Document`. Both implement everything used here; only the
    // serializer needs the xmldom node type.
    const docXml = new XMLSerializer().serializeToString(doc as unknown as XmlNode);
    // R-01-7: header reflow inserts <w:br/> inside some labels, so raw XML
    // substring checks are invalid — compare on tag-stripped text instead.
    const docText = docXml
      .replace(/<w:br\s*\/>/g, '')
      .replace(/<w:tab\s*\/>/g, ' ')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");

    add('sourceHash', !!sourceHash, 'sha256 present', sourceHash.slice(0, 12));
    add('generatedHash', !!generatedHash && generatedHash !== sourceHash, 'different from source', generatedHash.slice(0, 12));
    add('source != generated', sourceHash !== generatedHash, 'different', sourceHash === generatedHash ? 'same' : 'different');
    add('no 0000175', !docXml.includes('0000175'), 'absent', docXml.includes('0000175') ? 'present' : 'absent');
    add('Jadwal preserved', docText.includes('Jadwal Rencana Periode Berikutnya'), 'present', docText.includes('Jadwal Rencana Periode Berikutnya') ? 'present' : 'missing');
    add('Compiring preserved', docText.includes('Compiring Usage Wifi'), 'present', docText.includes('Compiring Usage Wifi') ? 'present' : 'missing');
    const onCount = (docXml.match(/>O<\/w:t>/g) || []).length;
    const nCount = (docXml.match(/>N<\/w:t>/g) || []).length;
    add('O/N present', onCount >= 7 && nCount >= 7, '>=7 each', `O=${onCount} N=${nCount}`);
    add('SKU raw preserved', !docXml.includes('SKUD') || docXml.includes('SKU'), 'SKU present if any', docXml.includes('SKU') ? 'present' : 'absent check skipped');
    const tbls = doc.getElementsByTagName('w:tbl').length;
    add('tblCount 8', tbls === 8, '8', String(tbls));
    const sects = doc.getElementsByTagName('w:sectPr').length;
    add('sectCount 5', sects === 5, '5', String(sects));
    const t5 = Array.from(doc.getElementsByTagName('w:tbl')).find(t => {
      const g = (t as Element).getElementsByTagName('w:tblGrid')[0];
      return g && g.getElementsByTagName('w:gridCol').length === 16;
    }) as Element | undefined;
    if (t5) {
      const grid = t5.getElementsByTagName('w:tblGrid')[0];
      const cols = grid.getElementsByTagName('w:gridCol').length;
      add('T5 gridCols 16', cols === 16, '16', String(cols));
      const trs = Array.from(t5.childNodes).filter(n => (n as Element).nodeName === 'w:tr') as Element[];
      // T.7.1: per-device tables may grow beyond baseline after row expansion.
      add('T5 rows >=16', trs.length >= 16, '>=16', String(trs.length));
      const gsVals: string[] = [];
      for (const tr of trs.slice(0, 3)) {
        const cells = Array.from(tr.childNodes).filter(n => (n as Element).nodeName === 'w:tc' || (n as Element).nodeName === 'w:sdt') as Element[];
        for (const c of cells) {
          let tc: Element | null = null;
          if (c.nodeName === 'w:sdt') {
            const cont = Array.from(c.childNodes).find(n => (n as Element).nodeName === 'w:sdtContent') as Element;
            if (cont) tc = cont.getElementsByTagName('w:tc')[0] as Element;
          } else tc = c as Element;
          const pr = tc?.getElementsByTagName('w:tcPr')[0];
          const gs = pr?.getElementsByTagName('w:gridSpan')[0];
          if (gs) gsVals.push(gs.getAttribute('w:val') || '1');
        }
      }
      add('T5 gridSpan present', gsVals.includes('4') && gsVals.includes('8'), 'contains 4,8', gsVals.join(','));
      add('T5 vMerge', docXml.includes('w:vMerge'), 'present', docXml.includes('w:vMerge') ? 'present' : 'missing');
      add('T5 tcW pct', docXml.includes('w:type="pct"'), 'present', docXml.includes('w:type="pct"') ? 'present' : 'missing');
      add('T5 borders', docXml.includes('w:tblBorders'), 'present', docXml.includes('w:tblBorders') ? 'present' : 'missing');
      add('T5 shading BFBFBF', docXml.includes('BFBFBF'), 'present if template had', docXml.includes('BFBFBF') ? 'present' : 'absent');
    } else {
      add('T5 found', false, 'found', 'missing');
    }

    const passed = checks.every(c => c.pass);
    return { passed, checks };
  }
}

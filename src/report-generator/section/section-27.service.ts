// @ts-nocheck
import { Injectable } from '@nestjs/common';
import { DocxTemplateService } from '../docx-template.service';

export type S27Evidence = { aliasRaw: string; battery: Buffer | null; wlan: Buffer | null; gsm: Buffer | null };

function relTarget(relsXml: string, rId: string): string | null {
  const re = new RegExp('Id="' + rId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*Target="([^"]+)"');
  const m = re.exec(relsXml);
  return m ? m[1] : null;
}

@Injectable()
export class Section27Service {
  constructor(private readonly tpl: DocxTemplateService) {}
  inject(doc: Document, reportDevices: any[], evidences?: S27Evidence[], zip?: any) {
    const t7 = this.tpl.findTableBySignature(doc, 5, 14);
    if (!t7) throw new Error('T7 Section 2.7 not found');

    // FIX T7 FLOATING LAYOUT & OVERLAP WITH SECTION 3 (PENUTUP):
    // In the master template, T7 has <w:tblpPr> (floating table anchor).
    // When the table expands across multiple pages (e.g. 30 devices in Medan),
    // Word/LibreOffice treats it as a floating object, causing the subsequent Section 3
    // paragraphs ("PENUTUP") to flow alongside and overlap the continued table on page 32!
    // Removing <w:tblpPr> restores inline flow so Section 3 cleanly follows the table.
    const tblPr = t7.getElementsByTagName('w:tblPr')[0];
    if (tblPr) {
      const tblpPr = tblPr.getElementsByTagName('w:tblpPr')[0];
      if (tblpPr) tblPr.removeChild(tblpPr);
    }

    // T.7.1: expand beyond the 13-row baseline when the snapshot is larger.
    const dataRows = this.tpl.ensureDataRows(t7, 1, 0, Math.max(reportDevices.length, 1));
    const byAlias = new Map((evidences ?? []).map(e => [e.aliasRaw, e]));
    for (let i = 0; i < dataRows.length; i++) {
      const tr = dataRows[i];
      const d = reportDevices[i];
      const cells = this.tpl.getLogicalCells(tr);
      if (!d) {
        // T.7 §12/§13: clear surplus rows for area-scoped snapshots.
        for (const c of cells) this.tpl.setCellText(c, '');
        continue;
      }
      if (cells[0]) this.tpl.setCellText(cells[0], String(i + 1), { isNumberCell: true });
      if (cells[1]) this.tpl.setCellText(cells[1], d.aliasRaw);
      const ev = d ? byAlias.get(d.aliasRaw) : undefined;
      // Swap media bytes behind existing floating anchors (geometry XML untouched):
      // cells[2]=Battery, cells[3]=WLAN, cells[4]=GSM. PNG replaces PNG part, JPEG replaces JPEG part.
      // EMPTY-REPORT RULE: a slot with no evidence gets its template token text cleared
      // ({GAMBAR ...} -> "") while the cell (widths/borders/geometry) is preserved.
      // T7 evidence cells contain no w:drawing anchors (text tokens only), so clearing
      // text cannot shift table geometry.
      const slots: [number, Buffer | null][] = [[2, ev?.battery ?? null], [3, ev?.wlan ?? null], [4, ev?.gsm ?? null]];
      for (const [ci, bytes] of slots) {
        const cell = cells[ci];
        if (!cell) continue;
        if (!bytes) {
          this.tpl.setCellText(cell, '');
          continue;
        }
        if (!zip) continue;
        const el = cell.nodeName === 'w:tc' ? cell : cell.getElementsByTagName('w:tc')[0];
        if (!el) continue;
        const blips = Array.from(el.getElementsByTagName('a:blip')) as Element[];
        const relsFile = zip.file('word/_rels/document.xml.rels');
        if (!relsFile) continue;
        const relsXml = relsFile.asText();
        for (const blip of blips) {
          const rId = blip.getAttribute('r:embed');
          if (!rId) continue;
          const target = relTarget(relsXml, rId);
          if (!target) continue;
          const partPath = 'word/' + target;
          const existing = zip.file(partPath);
          if (!existing) continue;
          const isPngPart = /\.png$/i.test(partPath);
          const looksPng = bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50;
          if (isPngPart !== looksPng) continue;
          zip.file(partPath, bytes);
        }
      }
    }
    // T.7.1 no-silent-loss: rendered aliases must equal the snapshot exactly.
    // (verify reads the alias column, so it holds with or without evidence bytes.)
    this.tpl.verifyRenderedDevices(t7, 1, 0, reportDevices.map(d => d.aliasRaw), '2.7');
  }
}

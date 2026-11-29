import { Injectable } from '@nestjs/common';
import type { Document, Element } from '@xmldom/xmldom';
import { DocxTemplateService } from '../docx-template.service';

export type S25Row = {
  date: string | null;
  alias: string | null;
  location: string | null;
  anomaly: string | null;
  solution: string | null;
  status: string | null;
};

@Injectable()
export class Section25Service {
  constructor(private readonly tpl: DocxTemplateService) {}
  inject(doc: Document, rows?: S25Row[]) {
    const t6 = this.tpl.findTableBySignature(doc, 7, 11);
    if (!t6) throw new Error('T6 Section 2.5 not found');
    // T.7.1: corrective rows are free-entry (0..N), NOT device-count based.
    // Grow beyond the 10-row template baseline — never silently truncate.
    const dataRows = this.tpl.ensureDataRows(t6, 1, 0, Math.max((rows ?? []).length, 1));
    if (!rows || rows.length === 0) {
      // EMPTY-REPORT RULE: clear every dynamic SDT cell (ghost words Tanggal/Alias/
      // Lokasi/Anomali/Solusi/Status AND the SDT date default 2025-02-20).
      // Row structure, headers, borders, shading, widths, geometry preserved.
      // Never auto-generate rows from Section 2.4 N.
      for (const tr of dataRows) {
        const cells = this.tpl.getLogicalCells(tr);
        // Col0 too: strip the native w:numPr numId=22 so an empty corrective
        // table shows no phantom "1." bullet. Empty text + no list = blank cell.
        if (cells[0]) this.tpl.setCellText(cells[0], '', { isNumberCell: true });
        for (let ci = 1; ci < cells.length; ci++) {
          const c = cells[ci];
          if (c.nodeName === 'w:sdt') this.tpl.clearCell(c);
          else this.tpl.setCellText(c, '');
        }
      }
      return;
    }
    rows.forEach((r, i) => {
      const cells = this.tpl.getLogicalCells(dataRows[i]);
      // cells: 0 No, 1 Tanggal, 2 Alias, 3 Lokasi, 4 Anomali, 5 Solusi, 6 Status
      // isNumberCell: T6 col0 rows carry native Word list numbering (w:numPr numId=22).
      // Stripping it (as 2.1-2.4/2.7 do) prevents Word rendering the native "1."
      // together with the injected "1" as a duplicated "1.1".
      if (cells[0]) this.tpl.setCellText(cells[0], String(i + 1), { isNumberCell: true });
      // Date SDT carries w:fullDate default 2025-02-20: unwrap to plain text cell
      // so the default can never leak into document.xml, even as metadata.
      if (cells[1]) {
        if (r.date) this.tpl.clearSdtToText(cells[1], r.date);
        else this.tpl.clearCell(cells[1]);
      }
      if (cells[2]) {
        if (r.alias) this.tpl.setCellText(cells[2], r.alias);
        else if (cells[2].nodeName === 'w:sdt') this.tpl.clearCell(cells[2]);
        else this.tpl.setCellText(cells[2], '');
      }
      if (cells[3]) {
        if (r.location) this.tpl.setCellText(cells[3], r.location);
        else if (cells[3].nodeName === 'w:sdt') this.tpl.clearCell(cells[3]);
        else this.tpl.setCellText(cells[3], '');
      }
      if (cells[4]) {
        if (r.anomaly) this.tpl.setCellTextMultiline(cells[4], r.anomaly);
        else if (cells[4].nodeName === 'w:sdt') this.tpl.clearCell(cells[4]);
        else this.tpl.setCellTextMultiline(cells[4], '');
      }
      if (cells[5]) {
        if (r.solution) this.tpl.setCellTextMultiline(cells[5], r.solution);
        else if (cells[5].nodeName === 'w:sdt') this.tpl.clearCell(cells[5]);
        else this.tpl.setCellTextMultiline(cells[5], '');
      }
      if (cells[6]) {
        if (r.status) this.tpl.setCellText(cells[6], r.status, { center: true });
        else if (cells[6].nodeName === 'w:sdt') this.tpl.clearCell(cells[6]);
        else this.tpl.setCellText(cells[6], '');
      }
    });
    // Surplus template rows (baseline 10 rows > user rows): blank every cell and
    // strip col0's native w:numPr so no phantom row number ("3.", "4." ...) renders
    // for rows the user never filled. Row structure/geometry preserved.
    for (let i = rows.length; i < dataRows.length; i++) {
      const cells = this.tpl.getLogicalCells(dataRows[i]);
      if (cells[0]) this.tpl.setCellText(cells[0], '', { isNumberCell: true });
      for (let ci = 1; ci < cells.length; ci++) {
        const c = cells[ci];
        if (c.nodeName === 'w:sdt') this.tpl.clearCell(c);
        else this.tpl.setCellText(c, '');
      }
    }
  }
}

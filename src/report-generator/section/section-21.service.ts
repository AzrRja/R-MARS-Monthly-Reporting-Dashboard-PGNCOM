import { Injectable } from '@nestjs/common';
import type { Document, Element } from '@xmldom/xmldom';
import { DocxTemplateService } from '../docx-template.service';

export type S21Row = { aliasRaw: string; plannedCurrent: string | null; realizedCurrent: string | null; description: string | null; plannedNext: string | null };

/** Snapshot field this section reads; callers may pass the full device record. */
export type S21Device = { aliasRaw: string };

@Injectable()
export class Section21Service {
  constructor(private readonly tpl: DocxTemplateService) {}
  inject(doc: Document, reportDevices: S21Device[], rows?: S21Row[]) {
    const t2 = this.tpl.findTableBySignature(doc, 7, 14);
    if (!t2) throw new Error('T2 Section 2.1 not found by signature gridCols7 rows14');
    // R-01-7: the master header carries a typo ("Jawal") in column 6 while
    // every other column/section heading uses "Jadwal". Corrected explicitly
    // (not silently) so the report reads consistently.
    const headerTr = Array.from(t2.childNodes).find((n) => n.nodeName === 'w:tr') as Element | undefined;
    if (headerTr) {
      const hCells = this.tpl.getLogicalCells(headerTr);
      if (hCells[6] && this.tpl.headerCellLabel(hCells[6]).includes('Jawal')) {
        this.tpl.setHeaderCellLabel(hCells[6], 'Jadwal Rencana Periode Berikutnya');
      }
      // Ensure all header cells are vertically centered for clean, balanced alignment
      for (const hc of hCells) {
        const tc = this.tpl.findDeepTc(hc);
        if (tc) {
          let tcPr = tc.getElementsByTagName('w:tcPr')[0];
          if (!tcPr) {
            tcPr = tc.ownerDocument!.createElement('w:tcPr');
            tc.insertBefore(tcPr, tc.firstChild);
          }
          let vAlign = tcPr.getElementsByTagName('w:vAlign')[0];
          if (!vAlign) {
            vAlign = tc.ownerDocument!.createElement('w:vAlign');
            tcPr.appendChild(vAlign);
          }
          vAlign.setAttribute('w:val', 'center');
        }
      }
    }
    // T.7.1: expand beyond the 13-row baseline when the snapshot is larger
    // (e.g. MEDAN 30). Fewer devices keep surplus-clear behavior below.
    const dataRows = this.tpl.ensureDataRows(t2, 1, 0, Math.max(reportDevices.length, 1));
    const byAlias = new Map((rows ?? []).map(r => [r.aliasRaw, r]));
    for (let i = 0; i < dataRows.length; i++) {
      const tr = dataRows[i];
      const d = reportDevices[i];
      const logical = this.tpl.getLogicalCells(tr);
      if (!d) {
        // T.7 §12/§13: area-scoped snapshots may be smaller than the template
        // row count — clear surplus rows so no sample data leaks.
        for (const c of logical) this.tpl.setCellText(c, '', { center: true });
        continue;
      }
      const aliasCell = logical[1];
      if (aliasCell) this.tpl.setCellText(aliasCell, d.aliasRaw, { center: true });
      if (logical[0]) this.tpl.setCellText(logical[0], String(i + 1), { isNumberCell: true, center: true });
      const manual = byAlias.get(d.aliasRaw);
      // EMPTY-REPORT RULE: always clear dynamic cells — null/empty => "" (never leave template token)
      // Logical cells: 0 No, 1 Alias, 2 planned, 3 realized, 4 description, 5 spacer, 6 plannedNext
      // compactDate: date columns are ~0.84" wide — 10pt wraps mid-year, 8pt fits one line
      if (logical[2]) this.tpl.setCellText(logical[2], manual?.plannedCurrent ?? '', { compactDate: true, center: true });
      if (logical[3]) this.tpl.setCellText(logical[3], manual?.realizedCurrent ?? '', { compactDate: true, center: true });
      if (logical[4]) this.tpl.setCellTextMultiline(logical[4], manual?.description ?? '', { center: true });
      if (logical[6]) this.tpl.setCellText(logical[6], manual?.plannedNext ?? '', { compactDate: true, center: true });
    }
    // T.7.1 no-silent-loss: rendered aliases must equal the snapshot exactly.
    this.tpl.verifyRenderedDevices(t2, 1, 0, reportDevices.map(d => d.aliasRaw), '2.1');
  }
}

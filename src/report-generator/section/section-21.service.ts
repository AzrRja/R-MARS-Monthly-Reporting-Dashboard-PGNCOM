// @ts-nocheck
import { Injectable } from '@nestjs/common';
import { DocxTemplateService } from '../docx-template.service';

export type S21Row = { aliasRaw: string; plannedCurrent: string | null; realizedCurrent: string | null; description: string | null; plannedNext: string | null };

@Injectable()
export class Section21Service {
  constructor(private readonly tpl: DocxTemplateService) {}
  inject(doc: Document, reportDevices: any[], rows?: S21Row[]) {
    const t2 = this.tpl.findTableBySignature(doc, 7, 14);
    if (!t2) throw new Error('T2 Section 2.1 not found by signature gridCols7 rows14');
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
        for (const c of logical) this.tpl.setCellText(c, '');
        continue;
      }
      const aliasCell = logical[1];
      if (aliasCell) this.tpl.setCellText(aliasCell, d.aliasRaw);
      if (logical[0]) this.tpl.setCellText(logical[0], String(i + 1), { isNumberCell: true });
      const manual = byAlias.get(d.aliasRaw);
      // EMPTY-REPORT RULE: always clear dynamic cells — null/empty => "" (never leave template token)
      // Logical cells: 0 No, 1 Alias, 2 planned, 3 realized, 4 description, 5 spacer, 6 plannedNext
      // compactDate: date columns are ~0.84" wide — 10pt wraps mid-year, 8pt fits one line
      if (logical[2]) this.tpl.setCellText(logical[2], manual?.plannedCurrent ?? '', { compactDate: true });
      if (logical[3]) this.tpl.setCellText(logical[3], manual?.realizedCurrent ?? '', { compactDate: true });
      if (logical[4]) this.tpl.setCellTextMultiline(logical[4], manual?.description ?? '');
      if (logical[6]) this.tpl.setCellText(logical[6], manual?.plannedNext ?? '', { compactDate: true });
    }
    // T.7.1 no-silent-loss: rendered aliases must equal the snapshot exactly.
    this.tpl.verifyRenderedDevices(t2, 1, 0, reportDevices.map(d => d.aliasRaw), '2.1');
  }
}

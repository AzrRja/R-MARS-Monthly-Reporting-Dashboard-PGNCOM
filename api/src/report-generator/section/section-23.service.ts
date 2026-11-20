import { Injectable } from '@nestjs/common';
import type { Document, Element } from '@xmldom/xmldom';
import { DocxTemplateService } from '../docx-template.service';

export type S23Row = {
  aliasRaw: string;
  batteryLevelRaw: string | null;
  wifiCurrentRaw: string | null;
  wifiPrevRaw: string | null;
  wifiComparisonRaw: string | null;
  gsmCurrentRaw: string | null;
  gsmPrevRaw: string | null;
  gsmComparisonRaw: string | null;
  gsm80PctRaw: string | null;
};

// Template T4 has exactly 10 columns (gridCols 10, verified by
// test/section-23-header.spec.ts): No. | Alias | Last Checked Battery Level (%) |
// Wifi Usage (MB) | Wifi Usage (MB) P-1 | Compiring Usage Wifi | GSM Usage (MB) |
// GSM Usage (MB) P-1 | Compiring Usage GSM | GSM 80% dari Maximum Quota (GB).
// The template carries ONE conflated "Last Checked Battery Level (%)" column, so
// there is no separate Last Checked column. Writing lastCheckedRaw here used to
// shift every value one column left (battery landed under Wifi Usage) and drop
// gsm80PctRaw into a non-existent 11th cell. Keep exactly 8 entries so values map
// to cells[2..9].
const COLS: (keyof Omit<S23Row, 'aliasRaw'>)[] = [
  'batteryLevelRaw',
  'wifiCurrentRaw',
  'wifiPrevRaw',
  'wifiComparisonRaw',
  'gsmCurrentRaw',
  'gsmPrevRaw',
  'gsmComparisonRaw',
  'gsm80PctRaw',
];

/** Snapshot fields this section reads; callers may pass the full device record. */
export type S23Device = { aliasRaw: string };

@Injectable()
export class Section23Service {
  constructor(private readonly tpl: DocxTemplateService) {}
  inject(doc: Document, reportDevices: S23Device[], rows?: S23Row[]) {
    const t4 = this.tpl.findTableBySignature(doc, 10, 14);
    if (!t4) throw new Error('T4 Section 2.3 not found');
    // R-01-1 (conservative): normalise the header row (row 0) so labels split
    // across two paragraphs as a layout artifact (e.g. "Wifi Usage" + "(MB)")
    // render on one line. Labels, characters, alignment, widths, tblGrid and
    // all geometry are preserved — only paragraph-count is collapsed.
    const headerTr = Array.from(t4.childNodes).find((n) => n.nodeName === 'w:tr') as Element | undefined;
    if (headerTr) {
      // R-01-7 Task A: the master header cell 9 carries a leftover form-field
      // SDT around "Maximum Quota" plus a dangling " GB" run, which renders as
      // two clipped non-bold fragments. Replace the whole cell content with the
      // real label (unit in parentheses) and drop the inner SDT.
      const headerCells = this.tpl.getLogicalCells(headerTr);
      if (headerCells[9]) {
        this.tpl.setHeaderCellLabel(headerCells[9], 'GSM 80% dari Maximum Quota (GB)');
      }
      // R-01-7 Task B: word-boundary wrapping + minimal per-cell shrink.
      this.tpl.normalizeTableHeader(t4);
    }
    // T.7.1: expand beyond the 13-row baseline (prototype = last data row;
    // row1 carries 5 SDTs vs 4 elsewhere, so cloning the last row is stable).
    const dataRows = this.tpl.ensureDataRows(t4, 1, 0, Math.max(reportDevices.length, 1));
    const byAlias = new Map((rows ?? []).map(r => [r.aliasRaw, r]));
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
      const aliasCell = cells[1];
      if (aliasCell) this.tpl.setCellText(aliasCell, d.aliasRaw);
      const manual = byAlias.get(d.aliasRaw);
      // cells[0]=No, cells[1]=Alias, cells[2..9]=the 8 remaining value columns in
      // template order. COLS is index-aligned with them: batteryLevelRaw is the
      // first entry and therefore lands in the "Last Checked Battery Level (%)"
      // column — the battery percentage the user typed, never a date.
      // EMPTY-REPORT RULE: always clear — null/empty => "" (never leave template token).
      // Supplied values injected verbatim (85/664/741/>/</-/37.85 — no normalization).
      COLS.forEach((key, ci) => {
        const v = manual ? manual[key] : null;
        if (cells[2 + ci]) {
          this.tpl.setCellText(cells[2 + ci], v ?? '');
        }
      });
    }
    // T.7.1 no-silent-loss: rendered aliases must equal the snapshot exactly.
    this.tpl.verifyRenderedDevices(t4, 1, 0, reportDevices.map(d => d.aliasRaw), '2.3');
  }
}

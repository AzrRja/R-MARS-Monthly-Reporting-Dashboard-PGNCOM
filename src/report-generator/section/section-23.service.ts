// @ts-nocheck
import { Injectable } from '@nestjs/common';
import { DocxTemplateService } from '../docx-template.service';

export type S23Row = {
  aliasRaw: string;
  lastCheckedRaw: string | null;
  batteryLevelRaw: string | null;
  wifiCurrentRaw: string | null;
  wifiPrevRaw: string | null;
  wifiComparisonRaw: string | null;
  gsmCurrentRaw: string | null;
  gsmPrevRaw: string | null;
  gsmComparisonRaw: string | null;
  gsm80PctRaw: string | null;
};

const COLS: (keyof Omit<S23Row, 'aliasRaw'>)[] = [
  'lastCheckedRaw',
  'batteryLevelRaw',
  'wifiCurrentRaw',
  'wifiPrevRaw',
  'wifiComparisonRaw',
  'gsmCurrentRaw',
  'gsmPrevRaw',
  'gsmComparisonRaw',
  'gsm80PctRaw',
];

@Injectable()
export class Section23Service {
  constructor(private readonly tpl: DocxTemplateService) {}
  inject(doc: Document, reportDevices: any[], rows?: S23Row[]) {
    const t4 = this.tpl.findTableBySignature(doc, 10, 14);
    if (!t4) throw new Error('T4 Section 2.3 not found');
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
      // cells[0]=No, cells[1]=Alias, cells[2..]=9 raw value columns in template order
      // EMPTY-REPORT RULE: always clear — null/empty => "" (never leave template token).
      // Supplied values injected verbatim (85/664/741/>/</-/37.85 — no normalization).
      COLS.forEach((key, ci) => {
        const v = manual ? manual[key] : null;
        if (cells[2 + ci]) {
          this.tpl.setCellText(cells[2 + ci], v ?? '', key === 'lastCheckedRaw' ? { compactDate: true } : undefined);
        }
      });
    }
    // T.7.1 no-silent-loss: rendered aliases must equal the snapshot exactly.
    this.tpl.verifyRenderedDevices(t4, 1, 0, reportDevices.map(d => d.aliasRaw), '2.3');
  }
}

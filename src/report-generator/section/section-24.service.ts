import { Injectable } from '@nestjs/common';
import type { Document, Element } from '@xmldom/xmldom';
import { DocxTemplateService } from '../docx-template.service';

export type S24Row = {
  aliasRaw: string;
  softwareOs: string | null;
  softwareApp: string | null;
  hardwareCamera: string | null;
  hardwareLcd: string | null;
  hardwareNetwork: string | null;
  hardwareCharge: string | null;
  systemModulation: string | null;
};

const PARAMS: (keyof Omit<S24Row, 'aliasRaw'>)[] = [
  'softwareOs',
  'softwareApp',
  'hardwareCamera',
  'hardwareLcd',
  'hardwareNetwork',
  'hardwareCharge',
  'systemModulation',
];

/** Snapshot field this section reads; callers may pass the full device record. */
export type S24Device = { aliasRaw: string };

@Injectable()
export class Section24Service {
  constructor(private readonly tpl: DocxTemplateService) {}
  inject(doc: Document, reportDevices: S24Device[], rows?: S24Row[]) {
    const t5 = this.tpl.findTableBySignature(doc, 16, 16);
    if (!t5) throw new Error('T5 Section 2.4 not found by signature gridCols16 rows16');
    // T.7.1: expand beyond the 13-row baseline (3 header rows: merged titles,
    // param headers, O/N sub-headers). All 13 template data rows are uniform
    // 16-cell rows with no gridSpan/vMerge, so the last-row prototype is safe.
    const dataRows = this.tpl.ensureDataRows(t5, 3, 0, Math.max(reportDevices.length, 1));
    const byAlias = new Map((rows ?? []).map(r => [r.aliasRaw, r]));
    const toOkNok = (v: string | null | undefined): 'OK' | 'NOK' | null => {
      if (v === 'O') return 'OK';
      if (v === 'N') return 'NOK';
      return null;
    };
    for (let i = 0; i < dataRows.length; i++) {
      const tr = dataRows[i];
      const d = reportDevices[i];
      const cells = this.tpl.getLogicalCells(tr);
      // T5 always has 13 template rows; smaller areas (DUMAI 10, PALEMBANG 10,
      // BATAM 12) leave surplus rows cleared by first clearing ALL states.
      for (let p = 0; p < PARAMS.length; p++) {
        const okCell = cells.slice(2)[p * 2];
        const nokCell = cells.slice(2)[p * 2 + 1];
        if (okCell) this.tpl.setSdtCheckbox(okCell, false);
        if (nokCell) this.tpl.setSdtCheckbox(nokCell, false);
      }
      if (!d) {
        // T.7 §12/§13: clear surplus alias/No cells too — no sample leakage.
        if (cells[0]) this.tpl.setCellText(cells[0], '');
        if (cells[1]) this.tpl.setCellText(cells[1], '');
        continue;
      }
      if (cells.length !== 16) throw new Error(`T5 row ${i + 3} logical cells expected 16 got ${cells.length}`);
      if (cells[0]) this.tpl.setCellText(cells[0], String(i + 1), { isNumberCell: true });
      if (cells[1]) this.tpl.setCellText(cells[1], d.aliasRaw);
      const manual = byAlias.get(d.aliasRaw);
      const sdtCells = cells.slice(2);
      for (let p = 0; p < PARAMS.length; p++) {
        const okCell = sdtCells[p * 2];
        const nokCell = sdtCells[p * 2 + 1];
        const v = toOkNok(manual ? manual[PARAMS[p]] : null);
        if (v === 'OK') {
          if (okCell) this.tpl.setSdtCheckbox(okCell, true);
          if (nokCell) this.tpl.setSdtCheckbox(nokCell, false);
        } else if (v === 'NOK') {
          if (okCell) this.tpl.setSdtCheckbox(okCell, false);
          if (nokCell) this.tpl.setSdtCheckbox(nokCell, true);
        } else {
          // blank/unset default — both unchecked, never auto-mark
          if (okCell) this.tpl.setSdtCheckbox(okCell, false);
          if (nokCell) this.tpl.setSdtCheckbox(nokCell, false);
        }
      }
    }
    // T.7.1 no-silent-loss: rendered aliases must equal the snapshot exactly.
    this.tpl.verifyRenderedDevices(t5, 3, 0, reportDevices.map(d => d.aliasRaw), '2.4');
  }
}

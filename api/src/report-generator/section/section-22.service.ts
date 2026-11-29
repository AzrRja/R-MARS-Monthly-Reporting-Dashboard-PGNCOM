import { Injectable } from '@nestjs/common';
import type { Document, Element } from '@xmldom/xmldom';
import { DocxTemplateService } from '../docx-template.service';

export type S22Row = { aliasRaw: string; subscribeNumber: string; displayValue: string | null };

/** Snapshot fields this section reads; callers may pass the full device record. */
export type S22Device = { aliasRaw: string; subscribeNumberRaw: string };

@Injectable()
export class Section22Service {
  constructor(private readonly tpl: DocxTemplateService) {}
  inject(doc: Document, reportDevices: S22Device[], rows?: S22Row[], totalRaw?: string | null) {
    const t3 = this.tpl.findTableBySignature(doc, 4, 15);
    if (!t3) throw new Error('T3 Section 2.2 not found');

    // Section 2.2 heading starts on a fresh page per official template budget (Page 17)
    // so Table 3 never splits across the page margin with stranded headers.
    let prev = t3.previousSibling;
    while (prev) {
      if ((prev as Element).nodeName === 'w:p') {
        const text = Array.from((prev as Element).getElementsByTagName('w:t')).map(t => t.textContent || '').join('');
        if (text.includes('Call Duration')) {
          let pPr = (prev as Element).getElementsByTagName('w:pPr')[0];
          if (!pPr) {
            pPr = doc.createElement('w:pPr');
            (prev as Element).insertBefore(pPr, (prev as Element).firstChild);
          }
          if (!pPr.getElementsByTagName('w:pageBreakBefore')[0]) {
            const pbb = doc.createElement('w:pageBreakBefore');
            pPr.insertBefore(pbb, pPr.firstChild);
          }
          break;
        }
      }
      prev = prev.previousSibling;
    }

    // T.7.1: expand data rows beyond the 13-row baseline; footerRows=1 keeps
    // the Total row last (clones insert BEFORE it, never clone it).
    const dataRows = this.tpl.ensureDataRows(t3, 1, 1, Math.max(reportDevices.length, 1));
    const byAlias = new Map((rows ?? []).map(r => [r.aliasRaw, r]));
    for (let i = 0; i < dataRows.length; i++) {
      const tr = dataRows[i];
      const d = reportDevices[i];
      const cells = this.tpl.getLogicalCells(tr);
      if (!d) {
        // T.7 §12/§13: snapshot smaller than the template (e.g. DUMAI 10 rows
        // in a 13-row table) — clear surplus rows completely so no sample
        // alias ({REG} AREA HEAD, etc.) and no stale data can leak.
        for (const c of cells) this.tpl.setCellText(c, '');
        continue;
      }
      if (cells[0]) this.tpl.setCellText(cells[0], String(i + 1), { isNumberCell: true });
      if (cells[1]) this.tpl.setCellText(cells[1], d.aliasRaw);
      if (cells[2]) this.tpl.setCellText(cells[2], d.subscribeNumberRaw);
      const manual = byAlias.get(d.aliasRaw);
      // EMPTY-REPORT RULE: always clear duration cell — null/empty => "" (never leave {Call Duration} token)
      if (cells[3]) this.tpl.setCellText(cells[3], manual?.displayValue ?? '');
    }
    // Total row (last row): single authoritative total from assembly, legacy form field NOT preserved.
    // EMPTY-REPORT RULE: no entered rows => total cell cleared to "" (never leave {Total Call Duration} token).
    // T.7 A: total shown as HH:MM:SS from the deterministic seconds sum.
    // T.7.1 no-silent-loss: rendered aliases must equal the snapshot exactly.
    this.tpl.verifyRenderedDevices(t3, 1, 1, reportDevices.map(d => d.aliasRaw), '2.2');
    const allRows = Array.from(t3.childNodes).filter(n => (n as Element).nodeName === 'w:tr') as Element[];
    const totalRow = allRows[allRows.length - 1];
    if (totalRow) {
      const cells = this.tpl.getLogicalCells(totalRow);
      const last = cells[cells.length - 1];
      if (last) this.tpl.setCellText(last, totalRaw != null && totalRaw !== '' ? totalRaw : '');
    }
  }
}

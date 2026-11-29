/** Cell-level text writers. Every function mutates the given tree in place. */
import type { Document, Element } from '@xmldom/xmldom';
import { findDeepTc } from './docx-table';

export type CellTextOptions = { compactDate?: boolean; isNumberCell?: boolean; center?: boolean };

export function setCellText(cellOrSdt: Element, text: string, opts?: CellTextOptions): void {
  const tc = findDeepTc(cellOrSdt);
  if (!tc) return;
  const doc = tc.ownerDocument!;
  // If cellOrSdt is wrapped in w:sdt, unwrap it into the direct table row to eliminate
  // content-control bounding boxes, field shading, and placeholder styling in Word/LibreOffice.
  if (cellOrSdt.nodeName === 'w:sdt' && cellOrSdt.parentNode) {
    cellOrSdt.parentNode.replaceChild(tc, cellOrSdt);
  }
  const allP = Array.from(tc.getElementsByTagName('w:p')) as Element[];
  let p = allP[0] as Element | undefined;
  if (!p) {
    p = doc.createElement('w:p');
    tc.appendChild(p);
  }
  // T7 alias cells hold ~14 paragraphs with the sample alias in a late
  // paragraph — rewriting only the first leaves stale sample text behind.
  // Empty every non-first paragraph's runs (structure/spacing kept) so no
  // sample text can survive in any cell. Single-paragraph cells unaffected.
  for (const extra of allP.slice(1)) {
    for (const r of Array.from(extra.getElementsByTagName('w:r')) as Element[]) {
      for (const t of Array.from(r.getElementsByTagName('w:t')) as Element[]) {
        t.textContent = '';
      }
    }
  }
  // Keep the original paragraph properties (alignment, spacing live in w:pPr),
  // but drop every existing run: the template fragments cell text across
  // multiple runs (e.g. "09//"|"09"|"2026"), and leaving any of them produces
  // split/overlapping output like "09//092026". The rPr of the first run is
  // reused so font/size styling is preserved.
  const origPPr = p.getElementsByTagName('w:pPr')[0]?.cloneNode(true) as Element | undefined;
  const firstR = p.getElementsByTagName('w:r')[0] as Element | undefined;
  const protoRPr = firstR?.getElementsByTagName('w:rPr')[0]?.cloneNode(true) as Element | undefined;
  if (protoRPr) {
    // Strip unintended placeholder style, highlight, or run shading from template/clones
    const rStyle = protoRPr.getElementsByTagName('w:rStyle')[0];
    if (rStyle && rStyle.getAttribute('w:val') === 'PlaceholderText') {
      protoRPr.removeChild(rStyle);
    }
    const hl = protoRPr.getElementsByTagName('w:highlight')[0];
    if (hl) protoRPr.removeChild(hl);
    const shd = protoRPr.getElementsByTagName('w:shd')[0];
    if (shd) protoRPr.removeChild(shd);
    // Ensure solid black text color for high contrast matching adjacent cells
    let colorEl = protoRPr.getElementsByTagName('w:color')[0];
    if (!colorEl) {
      colorEl = doc.createElement('w:color');
      protoRPr.appendChild(colorEl);
    }
    colorEl.setAttribute('w:val', '000000');
  }
  Array.from(p.childNodes).forEach((n) => p!.removeChild(n));
  let pPr = origPPr;
  if (!pPr && (opts?.isNumberCell || opts?.center)) {
    pPr = doc.createElement('w:pPr');
  }
  if (pPr) {
    // If setting explicit number text or number cell, strip any w:numPr and w:pStyle="ListParagraph"
    // to avoid double numbering with Word's native list numbering!
    if (opts?.isNumberCell) {
      const numPr = pPr.getElementsByTagName('w:numPr')[0];
      if (numPr) pPr.removeChild(numPr);
      const pStyle = pPr.getElementsByTagName('w:pStyle')[0];
      if (pStyle && pStyle.getAttribute('w:val') === 'ListParagraph') {
        pPr.removeChild(pStyle);
      }
    }
    if (opts?.isNumberCell || opts?.center) {
      let jc = pPr.getElementsByTagName('w:jc')[0];
      if (!jc) {
        jc = doc.createElement('w:jc');
        pPr.appendChild(jc);
      }
      jc.setAttribute('w:val', 'center');
    }
    p.appendChild(pPr);
  }
  if (opts?.center || opts?.isNumberCell) {
    let tcPr = tc.getElementsByTagName('w:tcPr')[0] as Element | undefined;
    if (!tcPr) {
      tcPr = doc.createElement('w:tcPr');
      tc.insertBefore(tcPr, tc.firstChild);
    }
    let vAlign = tcPr.getElementsByTagName('w:vAlign')[0] as Element | undefined;
    if (!vAlign) {
      vAlign = doc.createElement('w:vAlign');
      tcPr.appendChild(vAlign);
    }
    vAlign.setAttribute('w:val', 'center');

    // For narrow centered status/badge cells (e.g. "SELESAI" in Section 2.5),
    // reduce cell left/right margins so the badge fits comfortably without mid-word wrap.
    if (opts?.center && text.length > 5 && text.length <= 15) {
      let tcMar = tcPr.getElementsByTagName('w:tcMar')[0] as Element | undefined;
      if (!tcMar) {
        tcMar = doc.createElement('w:tcMar');
        tcPr.appendChild(tcMar);
      }
      let l = tcMar.getElementsByTagName('w:left')[0] || doc.createElement('w:left');
      l.setAttribute('w:w', '36');
      l.setAttribute('w:type', 'dxa');
      if (!l.parentNode) tcMar.appendChild(l);
      let r = tcMar.getElementsByTagName('w:right')[0] || doc.createElement('w:right');
      r.setAttribute('w:w', '36');
      r.setAttribute('w:type', 'dxa');
      if (!r.parentNode) tcMar.appendChild(r);
    }
  }
  const r = doc.createElement('w:r');
  if (protoRPr) {
    r.appendChild(protoRPr.cloneNode(true));
  } else {
    const rPr = doc.createElement('w:rPr');
    const colorEl = doc.createElement('w:color');
    colorEl.setAttribute('w:val', '000000');
    rPr.appendChild(colorEl);
    r.appendChild(rPr);
  }
  if (opts?.compactDate || (opts?.center && text.length > 5 && text.length <= 15)) {
    // DD/MM/YYYY at template 10pt overflows the ~0.84" date columns and wraps
    // mid-year ("09/09/202 6"). Shrink to 8pt/9pt so it fits one line.
    // Also shrink centered badges (e.g. "SELESAI") so they don't break as "SELES"/"AI".
    const targetSz = '16';
    let rPr = r.getElementsByTagName('w:rPr')[0] as Element | undefined;
    if (!rPr) {
      rPr = doc.createElement('w:rPr');
      r.appendChild(rPr);
    }
    const setSz = (tag: string) => {
      let el = rPr!.getElementsByTagName(tag)[0] as Element | undefined;
      if (!el) {
        el = doc.createElement(tag);
        rPr!.appendChild(el);
      }
      el.setAttribute('w:val', targetSz);
    };
    setSz('w:sz');
    setSz('w:szCs');
  }
  const t = doc.createElement('w:t');
  t.setAttribute('xml:space', 'preserve');
  t.textContent = text;
  r.appendChild(t);
  p.appendChild(r);
  if (opts?.compactDate) {
    // Keep the row together and prevent mid-date wrap: cantSplit on the row,
    // noWrap via w:widowControl off is not available per-cell, so rely on
    // smaller glyphs + keep-together. Row cantSplit is set by caller context;
    // here we ensure the paragraph does not add extra spacing.
    const pPr = p.getElementsByTagName('w:pPr')[0] as Element | undefined;
    if (pPr) {
      let spacing = pPr.getElementsByTagName('w:spacing')[0] as Element | undefined;
      if (!spacing) {
        spacing = doc.createElement('w:spacing');
        pPr.appendChild(spacing);
      }
      spacing.setAttribute('w:after', '0');
      spacing.setAttribute('w:line', '240');
      spacing.setAttribute('w:lineRule', 'auto');
    }
  }
}

export function clearCell(cellOrSdt: Element): void {
  // EMPTY-REPORT RULE: replace an SDT-wrapped cell (or plain cell) with a plain
  // empty w:tc that keeps the original w:tcPr (widths/alignment/shading) and an
  // empty paragraph. This removes SDT date defaults (e.g. 2025-02-20) and
  // placeholder ghost text (Tanggal/Alias/...) without touching table geometry.
  const doc = (cellOrSdt as any).ownerDocument as Document;
  const tc = findDeepTc(cellOrSdt);
  if (!tc) return;
  const tcPr = tc.getElementsByTagName('w:tcPr')[0]?.cloneNode(true) as Element | undefined;
  const parent = cellOrSdt.parentNode!;
  const fresh = doc.createElement('w:tc');
  if (tcPr) fresh.appendChild(tcPr);
  const p = doc.createElement('w:p');
  fresh.appendChild(p);
  parent.replaceChild(fresh, cellOrSdt);
}

export function clearSdtToText(sdt: Element, text: string): void {
  const tc = findDeepTc(sdt);
  if (!tc) return;
  const doc = tc.ownerDocument!;
  const tcPr = tc.getElementsByTagName('w:tcPr')[0]?.cloneNode(true) as Element | undefined;
  const origP = tc.getElementsByTagName('w:p')[0] as Element | undefined;
  const origPPr = origP?.getElementsByTagName('w:pPr')[0]?.cloneNode(true) as Element | undefined;
  const parent = sdt.parentNode!;
  const fresh = doc.createElement('w:tc');
  if (tcPr) {
    let vAlign = tcPr.getElementsByTagName('w:vAlign')[0] as Element | undefined;
    if (!vAlign) {
      vAlign = doc.createElement('w:vAlign');
      tcPr.appendChild(vAlign);
    }
    vAlign.setAttribute('w:val', 'center');
    fresh.appendChild(tcPr);
  }
  const p = doc.createElement('w:p');
  const pPr = origPPr || doc.createElement('w:pPr');
  const numPr = pPr.getElementsByTagName('w:numPr')[0];
  if (numPr) pPr.removeChild(numPr);
  const pStyle = pPr.getElementsByTagName('w:pStyle')[0];
  if (pStyle && pStyle.getAttribute('w:val') === 'ListParagraph') {
    pPr.removeChild(pStyle);
  }
  let jc = pPr.getElementsByTagName('w:jc')[0] as Element | undefined;
  if (!jc) {
    jc = doc.createElement('w:jc');
    pPr.appendChild(jc);
  }
  jc.setAttribute('w:val', 'center');
  let spacing = pPr.getElementsByTagName('w:spacing')[0] as Element | undefined;
  if (!spacing) {
    spacing = doc.createElement('w:spacing');
    pPr.appendChild(spacing);
  }
  spacing.setAttribute('w:after', '0');
  spacing.setAttribute('w:line', '240');
  spacing.setAttribute('w:lineRule', 'auto');
  p.appendChild(pPr);
  fresh.appendChild(p);

  const r = doc.createElement('w:r');
  const rPr = doc.createElement('w:rPr');
  const rFonts = doc.createElement('w:rFonts');
  rFonts.setAttribute('w:ascii', 'Aptos');
  rFonts.setAttribute('w:hAnsi', 'Aptos');
  rPr.appendChild(rFonts);
  const color = doc.createElement('w:color');
  color.setAttribute('w:val', '000000');
  rPr.appendChild(color);
  // Set date font size to 18 (9pt Aptos) so date like 02/10/2026 fits without wrapping mid-date
  const sz = doc.createElement('w:sz');
  sz.setAttribute('w:val', '18');
  rPr.appendChild(sz);
  const szCs = doc.createElement('w:szCs');
  szCs.setAttribute('w:val', '18');
  rPr.appendChild(szCs);
  r.appendChild(rPr);

  const t = doc.createElement('w:t');
  t.setAttribute('xml:space', 'preserve');
  t.textContent = text;
  r.appendChild(t);
  p.appendChild(r);
  parent.replaceChild(fresh, sdt);
}

export type CellMultilineOptions = { center?: boolean };

export function setCellTextMultiline(cellOrSdt: Element, text: string, opts?: CellMultilineOptions): void {
  const tc = findDeepTc(cellOrSdt);
  if (!tc) return;
  const doc = tc.ownerDocument!;
  if (cellOrSdt.nodeName === 'w:sdt' && cellOrSdt.parentNode) {
    cellOrSdt.parentNode.replaceChild(tc, cellOrSdt);
  }
  let p = tc.getElementsByTagName('w:p')[0] as Element;
  if (!p) {
    p = doc.createElement('w:p');
    tc.appendChild(p);
  }
  const origPPr = p.getElementsByTagName('w:pPr')[0]?.cloneNode(true) as Element | undefined;
  const protoR = p.getElementsByTagName('w:r')[0] as Element | undefined;
  const protoRPr = protoR?.getElementsByTagName('w:rPr')[0]?.cloneNode(true) as Element | undefined;
  if (protoRPr) {
    const rStyle = protoRPr.getElementsByTagName('w:rStyle')[0];
    if (rStyle && rStyle.getAttribute('w:val') === 'PlaceholderText') {
      protoRPr.removeChild(rStyle);
    }
    const hl = protoRPr.getElementsByTagName('w:highlight')[0];
    if (hl) protoRPr.removeChild(hl);
    const shd = protoRPr.getElementsByTagName('w:shd')[0];
    if (shd) protoRPr.removeChild(shd);
    let colorEl = protoRPr.getElementsByTagName('w:color')[0];
    if (!colorEl) {
      colorEl = doc.createElement('w:color');
      protoRPr.appendChild(colorEl);
    }
    colorEl.setAttribute('w:val', '000000');
  }
  const lines = text.split(/\r?\n/);
  Array.from(p.childNodes).forEach((n) => p!.removeChild(n));
  let pPr = origPPr;
  if (!pPr && opts?.center) {
    pPr = doc.createElement('w:pPr');
  }
  if (pPr) {
    if (opts?.center) {
      let jc = pPr.getElementsByTagName('w:jc')[0];
      if (!jc) {
        jc = doc.createElement('w:jc');
        pPr.appendChild(jc);
      }
      jc.setAttribute('w:val', 'center');
    }
    p.appendChild(pPr);
  }
  if (opts?.center) {
    let tcPr = tc.getElementsByTagName('w:tcPr')[0] as Element | undefined;
    if (!tcPr) {
      tcPr = doc.createElement('w:tcPr');
      tc.insertBefore(tcPr, tc.firstChild);
    }
    let vAlign = tcPr.getElementsByTagName('w:vAlign')[0] as Element | undefined;
    if (!vAlign) {
      vAlign = doc.createElement('w:vAlign');
      tcPr.appendChild(vAlign);
    }
    vAlign.setAttribute('w:val', 'center');
  }
  lines.forEach((line, idx) => {
    if (idx > 0) {
      const brR = tc.ownerDocument!.createElement('w:r');
      const br = tc.ownerDocument!.createElement('w:br');
      brR.appendChild(br);
      p.appendChild(brR);
    }
    const r = protoR ? (protoR.cloneNode(true) as Element) : tc.ownerDocument!.createElement('w:r');
    Array.from(r.getElementsByTagName('w:t')).forEach((n) => n.parentNode?.removeChild(n));
    Array.from(r.getElementsByTagName('w:rPr')).forEach((n) => n.parentNode?.removeChild(n));
    if (protoRPr) {
      r.appendChild(protoRPr.cloneNode(true));
    } else {
      const rPr = tc.ownerDocument!.createElement('w:rPr');
      const colorEl = tc.ownerDocument!.createElement('w:color');
      colorEl.setAttribute('w:val', '000000');
      rPr.appendChild(colorEl);
      r.appendChild(rPr);
    }
    const t = tc.ownerDocument!.createElement('w:t');
    t.setAttribute('xml:space', 'preserve');
    t.textContent = line;
    r.appendChild(t);
    p.appendChild(r);
  });
}

export function setSdtCheckbox(sdt: Element, checked: boolean): void {
  // T.7 §10–§11 ROOT-CAUSE FIX: Word/LibreOffice render the VISIBLE sym glyph
  // inside w:sdtContent, not the w14:checked flag. The flag alone was set, so
  // generated DOCX always showed the unchecked glyph (F0A8). Both must flip:
  // checked: flag=1 + sym F0FE (checkedState 00FE / Wingdings), unchecked:
  // flag=0 + sym F0A8 (uncheckedState 00A8 / Wingdings). Geometry untouched.
  const pr = Array.from(sdt.childNodes).find(
    (n) => (n as Element).nodeName === 'w:sdtPr',
  ) as Element;
  const cb = pr?.getElementsByTagName('w14:checkbox')[0] as Element | undefined;
  const checkedEl = cb?.getElementsByTagName('w14:checked')[0] as Element | undefined;
  if (checkedEl) checkedEl.setAttribute('w14:val', checked ? '1' : '0');
  const syms = sdt.getElementsByTagName('w:sym');
  for (let i = 0; i < syms.length; i++) {
    const sym = syms[i] as Element;
    if ((sym.getAttribute('w:font') || '').toLowerCase() === 'wingdings') {
      sym.setAttribute('w:char', checked ? 'F0FE' : 'F0A8');
    }
  }
}

export function getCellText(cellOrSdt: Element): string {
  const tc = findDeepTc(cellOrSdt);
  if (!tc) return '';
  return Array.from(tc.getElementsByTagName('w:t'))
    .map((n) => n.textContent || '')
    .join('');
}

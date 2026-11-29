/** Header measurement, wrapping and shrink logic (R-01-1 / R-01-7). */
import type { Document, Element, Node } from '@xmldom/xmldom';
import {
  closest,
  findDeepTc,
  getLogicalCells,
  gridWidths,
  spanOf,
} from './docx-table';

// ────────────────────────────────────────────────────────────────────────
// R-01-7 — table header typography and word-boundary wrapping.
//
// The master template gives some header columns far less width than their
// labels need at 10 pt, so Word/LibreOffice breaks them in the middle of a
// word ("Checke|d", "Compirin|g", "Statu|s", "Modulatio|n", "Syste|m",
// "Prose|s", "Applicatio|n"). Widening columns would change the official
// table geometry, so the fix is purely typographic:
//   1. break lines only at real word boundaries (space, camelCase seam,
//      before "(" / after ")") — never inside a word;
//   2. shrink ONLY the affected header cell, and only as far as needed,
//      with a documented 8 pt floor;
//   3. keep the label text byte-for-byte identical (breaks add no
//      characters, a break at a space leaves the space in the text), so
//      validators and existing label assertions still see the same string.
//
// APTOS_BOLD_10PT holds advance widths in pt measured from the LibreOffice
// render of the official template (Aptos Bold, 10 pt). It is used only for
// layout arithmetic, never to rewrite text.
// ────────────────────────────────────────────────────────────────────────

/** Advance widths (pt) of Aptos Bold at 10 pt, measured from the official template render. */
export const APTOS_BOLD_10PT: Record<string, number> = {
  ' ': 2.6, '%': 9.01, '&': 7.5, '(': 3.39, ')': 3.39, '*': 5.45, ',': 2.85, '-': 3.22, '.': 2.85, '/': 4.13,
  '0': 5.72, '1': 5.72, '2': 5.72, '3': 5.72, '4': 5.72, '5': 5.72, '6': 5.72, '7': 5.72, '8': 5.72, '9': 5.72,
  ':': 2.85, '=': 5.72, 'A': 6.9, 'B': 6.72, 'C': 6.37, 'D': 7.4, 'E': 5.6, 'F': 5.49, 'G': 7.24, 'H': 7.65,
  'I': 3.89, 'J': 3.31, 'K': 6.64, 'L': 5.65, 'M': 9.43, 'N': 8.13, 'O': 7.96, 'P': 6.28, 'Q': 7.78, 'R': 6.6,
  'S': 5.51, 'T': 5.79, 'U': 7.56, 'V': 6.5, 'W': 9.67, 'X': 5.86, 'Y': 5.66, 'Z': 6.2, '_': 4.44,
  'a': 6.04, 'b': 6.33, 'c': 5.14, 'd': 6.33, 'e': 5.91, 'f': 6.92, 'g': 6.33, 'h': 6.57, 'i': 3.05, 'j': 3.05,
  'k': 6.2, 'l': 3.05, 'm': 9.82, 'n': 6.57, 'o': 6.19, 'p': 6.33, 'q': 6.33, 'r': 4.54, 's': 4.97, 't': 4.34,
  'u': 6.57, 'v': 5.69, 'w': 8.56, 'x': 5.29, 'y': 5.69, 'z': 4.79,
};

/** Width in points of `text` set in Aptos Bold at `pt`. Unknown glyphs use a wide fallback. */
export function textWidthPt(text: string, pt: number): number {
  let w = 0;
  for (const ch of text) w += APTOS_BOLD_10PT[ch] ?? 6.5;
  return (w * pt) / 10;
}

/** Break opportunities inside a header label: after a space, before "(", after ")", camelCase seams. */
function headerBreakOffsets(label: string): number[] {
  const offs = new Set<number>();
  for (let i = 1; i < label.length; i++) {
    const ch = label[i];
    const prev = label[i - 1];
    if (ch === '(' || prev === ')' || prev === ' ' || (/[A-Z]/.test(ch) && /[a-z]/.test(prev))) offs.add(i);
  }
  return [...offs].sort((a, b) => a - b);
}

/**
 * Text width of the section that contains `tbl`, in twips. A section's
 * geometry lives in the sectPr of the LAST paragraph of that section (or the
 * body-level sectPr for the final section), so we look forward from the table.
 */
export function getSectionTextWidthTwips(tbl: Element): number {
  const doc = tbl.ownerDocument!;
  const body = doc.getElementsByTagName('w:body')[0] as Element | undefined;
  if (!body) return 9360; // A4 portrait minus 1" margins — safe fallback
  const kids = Array.from(body.childNodes).filter((n) => (n as Element).nodeType === 1) as Element[];
  // A table can be nested (e.g. inside w:sdt) — resolve the top-level body
  // child that contains it, because sections are delimited at body level.
  let top: Element | null = tbl;
  while (top && top.parentNode && top.parentNode !== body) top = top.parentNode as Element;
  const at = top ? kids.indexOf(top) : -1;
  let sect: Element | undefined;
  for (let i = at + 1; i < kids.length; i++) {
    const found = kids[i].getElementsByTagName('w:sectPr')[0] as Element | undefined;
    if (found) {
      sect = found;
      break;
    }
  }
  if (!sect) sect = body.getElementsByTagName('w:sectPr')[0] as Element | undefined;
  if (!sect) return 9360;
  const pgSz = sect.getElementsByTagName('w:pgSz')[0] as Element | undefined;
  const pgMar = sect.getElementsByTagName('w:pgMar')[0] as Element | undefined;
  const num = (el: Element | undefined, name: string): number => {
    const v = el?.getAttribute(name);
    const n = v ? parseInt(v, 10) : NaN;
    return isNaN(n) ? 0 : n;
  };
  const w = num(pgSz, 'w:w');
  if (!w) return 9360;
  return Math.max(1440, w - num(pgMar, 'w:left') - num(pgMar, 'w:right'));
}

/** Effective left+right cell margins (twips) for a cell, honouring table-level overrides. */
export function marginTwips(tbl: Element | null, tc: Element): number {
  const own = tc.getElementsByTagName('w:tcMar')[0] as Element | undefined;
  const tblMar = tbl?.getElementsByTagName('w:tblCellMar')[0] as Element | undefined;
  const side = (name: string): number => {
    const from = (el: Element | undefined): number | null => {
      const e = el?.getElementsByTagName(name)[0] as Element | undefined;
      if (!e) return null;
      const n = parseInt(e.getAttribute('w:w') || '', 10);
      return isNaN(n) ? null : n;
    };
    const v = from(own) ?? from(tblMar);
    return v ?? 108;
  };
  return side('w:left') + side('w:right');
}

/** Left+right paragraph indentation (twips) applied inside a cell's first paragraph. */
export function indentTwips(tc: Element): number {
  const p = tc.getElementsByTagName('w:p')[0] as Element | undefined;
  const ind = p?.getElementsByTagName('w:ind')[0] as Element | undefined;
  if (!ind) return 0;
  const l = parseInt(ind.getAttribute('w:left') || ind.getAttribute('w:start') || '0', 10) || 0;
  const r = parseInt(ind.getAttribute('w:right') || ind.getAttribute('w:end') || '0', 10) || 0;
  return l + r;
}

/** Inner usable width of a table cell in twips (grid share of the section width, minus margins). */
function cellAvailTwips(tbl: Element, tc: Element): number {
  // Rotated (btLr) header cells run their text bottom-to-top, so a "line" is
  // limited by the ROW HEIGHT, not the column width. T5 row 1 is the only
  // place the official template does this.
  const textDir = tc.getElementsByTagName('w:textDirection')[0] as Element | undefined;
  if (textDir?.getAttribute('w:val') === 'btLr') {
    const tr = closest(tc, 'w:tr');
    const trH = tr?.getElementsByTagName('w:trHeight')[0] as Element | undefined;
    const h = trH ? parseInt(trH.getAttribute('w:val') || '0', 10) || 0 : 0;
    if (h > 0) return Math.max(240, h - marginTwips(tbl, tc));
  }
  const grid = gridWidths(tbl);
  const total = grid.reduce((a, b) => a + b, 0) || 1;
  const { col, span } = spanOf(tc);
  const rowCells = Array.from((closest(tc, 'w:tr')?.childNodes ?? []) as ArrayLike<Node>)
    .filter((n) => (n as Element).nodeName === 'w:tc');
  const cellTw = grid.slice(col, col + span).reduce((a, b) => a + b, 0) || Math.round(total / Math.max(1, rowCells.length));
  const sectionTw = getSectionTextWidthTwips(tbl);
  const scaled = (cellTw * sectionTw) / total;
  return Math.max(240, scaled - marginTwips(tbl, tc));
}

/** Current font size (pt) of the first run in a cell, defaulting to 10. */
function cellFontPt(tc: Element): number {
  const sz = tc.getElementsByTagName('w:sz')[0] as Element | undefined;
  const v = sz?.getAttribute('w:val');
  const n = v ? parseInt(v, 10) : NaN;
  return isNaN(n) ? 10 : n / 2;
}

/**
 * R-01-1 (conservative): collapse a header cell's MULTIPLE paragraphs into one.
 *
 * The master T4 header has some labels split across two paragraphs purely as a
 * layout artifact (e.g. "Wifi Usage" + "(MB)") which renders an awkward stacked
 * header. This joins the paragraph texts with a single space and normalises
 * whitespace, WITHOUT changing:
 *   - w:tcPr (tcW width, borders, shading, vAlign, gridSpan)
 *   - w:jc alignment (center preserved from the first paragraph's pPr)
 *   - any run text characters (only interparable whitespace artifacts are merged)
 * It does NOT touch tblGrid or any column geometry.
 *
 * Safety: the join inserts a space ONLY when neither side already provides one,
 * so a meaningful character is never removed. The first paragraph (with its
 * original pPr/rPr) is reused; later paragraphs' runs are folded into it.
 */
export function normalizeHeaderCellParagraphs(cellOrSdt: Element): void {
  const tc = findDeepTc(cellOrSdt);
  if (!tc) return;
  const doc = tc.ownerDocument!;
  const allP = Array.from(tc.getElementsByTagName('w:p')) as Element[];
  if (allP.length <= 1) return; // already single-line — leave untouched

  // Concatenate each paragraph's text; join paragraphs with a single space.
  const parts = allP.map((p) =>
    Array.from(p.getElementsByTagName('w:t'))
      .map((t) => t.textContent || '')
      .join(''),
  );
  const joined = parts.join(' ').replace(/\s+/g, ' ').trim();

  // Keep the first paragraph; drop the rest. Insert a single clean run into it.
  const keep = allP[0];
  for (const extra of allP.slice(1)) {
    if (extra.parentNode) extra.parentNode.removeChild(extra);
  }
  const protoRPr = keep.getElementsByTagName('w:rPr')[0]?.cloneNode(true) as Element | undefined;
  Array.from(keep.getElementsByTagName('w:r')).forEach((r) => r.parentNode?.removeChild(r));
  const r = doc.createElement('w:r');
  if (protoRPr) r.appendChild(protoRPr);
  const t = doc.createElement('w:t');
  t.setAttribute('xml:space', 'preserve');
  t.textContent = joined;
  r.appendChild(t);
  keep.appendChild(r);
}

/**
 * R-01-7: rewrite a header cell so its label wraps only at word boundaries,
 * shrinking the cell's font (never below 8 pt) only as far as required.
 * The concatenated text is always byte-identical to `label`.
 */
export function reflowHeaderCell(cellOrSdt: Element, label: string): void {
  const tc = findDeepTc(cellOrSdt);
  if (!tc) return;
  const doc = tc.ownerDocument!;
  const tbl = closest(tc, 'w:tbl');

  const allP = Array.from(tc.getElementsByTagName('w:p')) as Element[];
  const keep = allP[0] || doc.createElement('w:p');
  if (!allP[0]) tc.appendChild(keep);
  for (const extra of allP.slice(1)) if (extra.parentNode) extra.parentNode.removeChild(extra);

  const protoRPr = keep.getElementsByTagName('w:rPr')[0]?.cloneNode(true) as Element | undefined;
  Array.from(keep.getElementsByTagName('w:r')).forEach((r) => r.parentNode?.removeChild(r));
  // Drop leftover content controls so no empty placeholder box can render.
  for (const sdt of Array.from(keep.getElementsByTagName('w:sdt')) as Element[]) {
    if (sdt.parentNode) sdt.parentNode.removeChild(sdt);
  }

  const textDir = tc.getElementsByTagName('w:textDirection')[0] as Element | undefined;
  const isBtLr = textDir?.getAttribute('w:val') === 'btLr';

  if (isBtLr) {
    // Rotated btLr headers run bottom-to-top in narrow (~20pt) columns.
    // Line breaks (<w:br/>) create side-by-side vertical columns that overflow
    // the cell width and clip text (e.g. cutting off "Check" in "Modulation Check").
    // Remove paragraph indents and keep text on a single line, shrinking font to 8pt.
    const pPr = keep.getElementsByTagName('w:pPr')[0];
    if (pPr) {
      const ind = pPr.getElementsByTagName('w:ind')[0];
      if (ind) pPr.removeChild(ind);
    }
  }

  const basePt = protoRPr
    ? ((): number => {
        const sz = protoRPr.getElementsByTagName('w:sz')[0] as Element | undefined;
        const v = sz?.getAttribute('w:val');
        const n = v ? parseInt(v, 10) : NaN;
        return isNaN(n) ? cellFontPt(tc) : n / 2;
      })()
    : cellFontPt(tc);

  const availPt = tbl ? cellAvailTwips(tbl, tc) * 0.05 : 60;
  const offsets = isBtLr ? [] : headerBreakOffsets(label);
  // Word tolerates a hair of overflow inside cell padding ("No." is ~1.2 pt
  // wider than the narrowest grid column yet has always rendered on one
  // line). Multi-word phrases like "Level (%)" also stay together under limitPt.
  const limitPt = availPt + 1.5;

  // Choose the largest size (>= 8 pt, in 0.5 pt steps) at which a greedy
  // word-boundary wrap fits the cell.
  let chosenPt = basePt;
  let lines: string[] | null = null;
  for (let pt = basePt; pt >= 8 - 1e-9; pt -= 0.5) {
    const greedy: string[] = [];
    let start = 0;
    let ok = true;
    while (start < label.length) {
      const rest = label.slice(start);
      // Single-word line must fit strictly within availPt so LibreOffice never breaks
      // trailing letters onto a new line ("Syste|m", "Compirin|g", "Statu|s", "No|.").
      const restIsSingleWord = !rest.trim().includes(' ');
      const restMax = restIsSingleWord ? availPt : limitPt;
      if (textWidthPt(rest.trimEnd(), pt) <= restMax) {
        greedy.push(rest);
        break;
      }
      let end = label.length;
      let best = -1;
      for (const off of offsets) {
        if (off <= start) continue;
        if (textWidthPt(label.slice(start, off).trimEnd(), pt) <= limitPt) best = off;
        else break;
      }
      if (best > 0) end = best;
      const slice = label.slice(start, end);
      const sliceIsSingleWord = !slice.trim().includes(' ');
      const sliceMax = sliceIsSingleWord ? availPt : limitPt;
      if (textWidthPt(slice.trimEnd(), pt) > sliceMax) {
        ok = false;
        break;
      }
      greedy.push(slice);
      start = end;
    }
    if (ok) {
      chosenPt = pt;
      lines = greedy;
      break;
    }
  }
  if (!lines) lines = [label]; // cannot fit even at the floor — keep one unwrapped line

  const sizeVal = String(Math.round(chosenPt * 2));
  lines.forEach((line, idx) => {
    if (idx > 0) {
      const brR = doc.createElement('w:r');
      const br = doc.createElement('w:br');
      brR.appendChild(br);
      keep.appendChild(brR);
    }
    const r = doc.createElement('w:r');
    const rPr = protoRPr ? (protoRPr.cloneNode(true) as Element) : doc.createElement('w:rPr');
    if (!rPr.parentNode) r.appendChild(rPr);
    let szEl = rPr.getElementsByTagName('w:sz')[0] as Element | undefined;
    if (!szEl) {
      szEl = doc.createElement('w:sz');
      rPr.appendChild(szEl);
    }
    szEl.setAttribute('w:val', sizeVal);
    let szCs = rPr.getElementsByTagName('w:szCs')[0] as Element | undefined;
    if (!szCs) {
      szCs = doc.createElement('w:szCs');
      rPr.appendChild(szCs);
    }
    szCs.setAttribute('w:val', sizeVal);
    // Ensure all table headers are bold (Aptos Bold), including Section 2.7 Alias & Evidence Battery
    let bEl = rPr.getElementsByTagName('w:b')[0] as Element | undefined;
    if (!bEl) {
      bEl = doc.createElement('w:b');
      rPr.appendChild(bEl);
    }
    let bCsEl = rPr.getElementsByTagName('w:bCs')[0] as Element | undefined;
    if (!bCsEl) {
      bCsEl = doc.createElement('w:bCs');
      rPr.appendChild(bCsEl);
    }
    const t = doc.createElement('w:t');
    t.setAttribute('xml:space', 'preserve');
    t.textContent = line;
    r.appendChild(t);
    keep.appendChild(r);
  });

  // Ensure every header cell is vertically centered in its row.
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

  // For narrow column 'No.' headers, reduce cell margins so the label stays neatly on 1 line
  if (label === 'No.' || label === 'No') {
    let tcMar = tcPr.getElementsByTagName('w:tcMar')[0] as Element | undefined;
    if (!tcMar) {
      tcMar = doc.createElement('w:tcMar');
      tcPr.appendChild(tcMar);
    }
    for (const side of ['w:left', 'w:right']) {
      let m = tcMar.getElementsByTagName(side)[0] as Element | undefined;
      if (!m) {
        m = doc.createElement(side);
        tcMar.appendChild(m);
      }
      m.setAttribute('w:w', '36');
      m.setAttribute('w:type', 'dxa');
    }
  }

  // Keep the cell's own paragraph mark in sync so an empty run set cannot
  // fall back to a larger inherited size.
  let pPr = keep.getElementsByTagName('w:pPr')[0] as Element | undefined;
  if (!pPr) {
    pPr = doc.createElement('w:pPr');
    keep.insertBefore(pPr, keep.firstChild);
  }
  let markRPr = pPr.getElementsByTagName('w:rPr')[0] as Element | undefined;
  if (!markRPr) {
    markRPr = doc.createElement('w:rPr');
    pPr.appendChild(markRPr);
  }
  let markSz = markRPr.getElementsByTagName('w:sz')[0] as Element | undefined;
  if (!markSz) {
    markSz = doc.createElement('w:sz');
    markRPr.appendChild(markSz);
  }
  markSz.setAttribute('w:val', sizeVal);
}

/** Concatenated text of a cell, ignoring paragraph and line-break structure. */
export function headerCellLabel(cellOrSdt: Element): string {
  const tc = findDeepTc(cellOrSdt);
  if (!tc) return '';
  // Join paragraphs with a space only when neither side already supplies
  // whitespace, so layout-artifact splits ("Wifi Usage" + "(MB)") read as one
  // label without inventing or dropping characters elsewhere.
  const parts = (Array.from(tc.getElementsByTagName('w:p')) as Element[])
    .map((p) => Array.from(p.getElementsByTagName('w:t')).map((t) => t.textContent || '').join(''))
    .filter((s) => s.length > 0);
  let out = '';
  for (const part of parts) {
    if (out && !/\s$/.test(out) && !/^\s/.test(part)) out += ' ';
    out += part;
  }
  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Replace a header cell's entire content with `label` as a single plain run,
 * dropping any nested w:sdt form field. tcPr, pPr/jc and run styling kept.
 */
export function setHeaderCellLabel(cellOrSdt: Element, label: string): void {
  const tc = findDeepTc(cellOrSdt);
  if (!tc) return;
  const doc = tc.ownerDocument!;
  if (cellOrSdt.nodeName === 'w:sdt' && cellOrSdt.parentNode) {
    cellOrSdt.parentNode.replaceChild(tc, cellOrSdt);
  }
  const allP = Array.from(tc.getElementsByTagName('w:p')) as Element[];
  const keep = allP[0] || doc.createElement('w:p');
  if (!allP[0]) tc.appendChild(keep);
  for (const extra of allP.slice(1)) if (extra.parentNode) extra.parentNode.removeChild(extra);
  const protoRPr = keep.getElementsByTagName('w:rPr')[0]?.cloneNode(true) as Element | undefined;
  for (const r of Array.from(keep.getElementsByTagName('w:r')) as Element[]) r.parentNode?.removeChild(r);
  // Unwrap nested content controls left inside the paragraph.
  for (const sdt of Array.from(keep.getElementsByTagName('w:sdt')) as Element[]) {
    if (sdt.parentNode) sdt.parentNode.removeChild(sdt);
  }
  const r = doc.createElement('w:r');
  if (protoRPr) r.appendChild(protoRPr);
  const t = doc.createElement('w:t');
  t.setAttribute('xml:space', 'preserve');
  t.textContent = label;
  r.appendChild(t);
  keep.appendChild(r);
}

/**
 * R-01-7 Task B: normalise the header rows of one table — word-boundary
 * wrapping plus the minimum font shrink needed to fit. Header row 0 is
 * always treated as a header; 16-column tables (T5) also have a rotated
 * sub-header row 1. Idempotent: re-running on already-reflowed cells keeps
 * the same text and re-derives the same wrap.
 */
export function normalizeTableHeader(tbl: Element): void {
  const rows = Array.from(tbl.childNodes).filter((n) => (n as Element).nodeName === 'w:tr') as Element[];
  const gridCols = gridWidths(tbl).length;
  if (gridCols === 16 && rows[1]) {
    // T5 Section 2.4 rotated header row: ensure height is at least 1750 twips so rotated
    // single-line labels (Operating System, Application, Modulation Check) have enough
    // vertical room at 8pt Aptos without mid-word or mid-phrase wrapping.
    const r1 = rows[1];
    let trPr = r1.getElementsByTagName('w:trPr')[0] as Element | undefined;
    if (!trPr) {
      trPr = tbl.ownerDocument!.createElement('w:trPr');
      r1.insertBefore(trPr, r1.firstChild);
    }
    let trH = trPr.getElementsByTagName('w:trHeight')[0] as Element | undefined;
    if (!trH) {
      trH = tbl.ownerDocument!.createElement('w:trHeight');
      trPr.appendChild(trH);
    }
    const curH = parseInt(trH.getAttribute('w:val') || '0', 10);
    if (curH < 1750) {
      trH.setAttribute('w:val', '1750');
    }
  }
  const headerRows = rows.slice(0, gridCols === 16 ? 2 : 1);
  for (const tr of headerRows) {
    let trPr = tr.getElementsByTagName('w:trPr')[0] as Element | undefined;
    if (!trPr) {
      trPr = tbl.ownerDocument!.createElement('w:trPr');
      tr.insertBefore(trPr, tr.firstChild);
    }
    if (!trPr.getElementsByTagName('w:tblHeader')[0]) {
      trPr.appendChild(tbl.ownerDocument!.createElement('w:tblHeader'));
    }
    if (!trPr.getElementsByTagName('w:cantSplit')[0]) {
      trPr.appendChild(tbl.ownerDocument!.createElement('w:cantSplit'));
    }
    for (const cell of getLogicalCells(tr)) {
      const label = headerCellLabel(cell);
      if (!label) continue;
      reflowHeaderCell(cell, label);
    }
  }
}

/** R-01-7 Task B: apply header reflow to every table in the document. */
export function normalizeAllTableHeaders(doc: Document): void {
  const tables = Array.from(doc.getElementsByTagName('w:tbl')) as Element[];
  for (const tbl of tables) normalizeTableHeader(tbl);
}

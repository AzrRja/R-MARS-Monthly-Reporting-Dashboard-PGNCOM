/** Structural lookups on the generated document tree. No IO, no text rewriting. */
import type { Document, Element } from '@xmldom/xmldom';

export function findTablesByGridCols(doc: Document, gridCols: number): Element[] {
  const tbls = Array.from(doc.getElementsByTagName('w:tbl')) as Element[];
  return tbls.filter((tbl) => {
    const grid = tbl.getElementsByTagName('w:tblGrid')[0];
    if (!grid) return false;
    const cols = grid.getElementsByTagName('w:gridCol');
    return cols.length === gridCols;
  });
}

export function findTableBySignature(
  doc: Document,
  gridCols: number,
  expectedRows: number,
): Element | null {
  const cands = findTablesByGridCols(doc, gridCols);
  const rowCount = (tbl: Element): number => {
    const rows = Array.from(tbl.childNodes).filter(
      (n) => (n as Element).nodeName === 'w:tr',
    ) as Element[];
    return rows.length || tbl.getElementsByTagName('w:tr').length;
  };
  for (const tbl of cands) {
    if (rowCount(tbl) === expectedRows) return tbl;
  }
  // T.7.1: after dynamic row expansion a per-device table legitimately has
  // MORE rows than baseline — prefer the smallest table with at least
  // expectedRows instead of blindly returning the first candidate.
  let best: Element | null = null;
  let bestCount = Infinity;
  for (const tbl of cands) {
    const c = rowCount(tbl);
    if (c >= expectedRows && c < bestCount) {
      best = tbl;
      bestCount = c;
    }
  }
  return best || cands[0] || null;
}

export function walkEls(root: Element, cb: (el: Element) => void): void {
  cb(root);
  const kids = root.childNodes;
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i] as Element;
    if (k && k.nodeType === 1) walkEls(k, cb);
  }
}

// T.7.1 — dynamic row expansion for per-device tables (e.g. MEDAN 30 devices
// vs the 13-row template baseline). Clones the LAST data row (the stable
// uniform prototype) via cloneNode(true), so tblGrid/tcW/gridSpan/vMerge/
// tcPr/borders/shading/alignment/row height and run/paragraph properties are
// preserved. The master template FILE is never modified — expansion happens
// on the in-memory generation copy only. Pass footerRows=1 for tables with a
// trailing total row (2.2) so clones are inserted BEFORE it.
// Cloned SDT <w:id> values are remapped to unique ids (template ids are
// random 32-bit ints; small positives are unused, so 100001+ is
// collision-free). w14:paraId attributes are remapped the same way.
export function ensureDataRows(
  tbl: Element,
  headerRows: number,
  footerRows: number,
  needDataRows: number,
): Element[] {
  const all = Array.from(tbl.childNodes).filter(
    (n) => (n as Element).nodeName === 'w:tr',
  ) as Element[];
  const dataEnd = footerRows > 0 ? all.length - footerRows : all.length;
  const data = all.slice(headerRows, dataEnd);
  if (needDataRows < 1 || data.length >= needDataRows) return data;
  if (data.length === 0) throw new Error('ensureDataRows: no prototype data row to clone');
  const doc = tbl.ownerDocument!;
  const usedIds = new Set<number>();
  const usedPara = new Set<string>();
  walkEls(doc.documentElement as unknown as Element, (el) => {
    if (el.nodeName === 'w:id') {
      const v = parseInt(el.getAttribute('w:val') || '', 10);
      if (!isNaN(v)) usedIds.add(v);
    }
    const p = el.getAttribute && el.getAttribute('w14:paraId');
    if (p) usedPara.add(p);
  });
  let nextId = 100001;
  const freshId = (): string => {
    while (usedIds.has(nextId)) nextId++;
    const v = nextId++;
    usedIds.add(v);
    return String(v);
  };
  let nextPara = 0x100000;
  const freshPara = (): string => {
    let h: string;
    do {
      h = 'EE' + (nextPara++).toString(16).toUpperCase().padStart(6, '0');
    } while (usedPara.has(h));
    usedPara.add(h);
    return h;
  };
  const proto = data[data.length - 1];
  const anchor = footerRows > 0 ? all[all.length - footerRows] : null;
  const out = [...data];
  while (out.length < needDataRows) {
    const clone = proto.cloneNode(true) as Element;
    walkEls(clone, (el) => {
      if (el.nodeName === 'w:id') el.setAttribute('w:val', freshId());
      if (el.getAttribute && el.getAttribute('w14:paraId')) el.setAttribute('w14:paraId', freshPara());
    });
    tbl.insertBefore(clone, anchor);
    out.push(clone);
  }
  return out;
}

export function findDeepTc(cellOrSdt: Element): Element | null {
  if (cellOrSdt.nodeName === 'w:tc') return cellOrSdt;
  const tcs = cellOrSdt.getElementsByTagName('w:tc');
  return (tcs[0] as Element) || null;
}

/** Nearest ancestor with the given node name (cells can sit inside w:sdt/w:sdtContent). */
export function closest(el: Element | null, name: string): Element | null {
  let cur: Element | null = el;
  while (cur && cur.nodeName !== name) cur = cur.parentNode as Element | null;
  return cur;
}

export function getLogicalCells(tr: Element): Element[] {
  return Array.from(tr.childNodes).filter((n) => {
    const name = (n as Element).nodeName;
    return name === 'w:tc' || name === 'w:sdt';
  }) as Element[];
}

/** Grid column widths (dxa) of a table. */
export function gridWidths(tbl: Element): number[] {
  const gridEl = tbl.getElementsByTagName('w:tblGrid')[0] as Element | undefined;
  const cols = gridEl ? (Array.from(gridEl.getElementsByTagName('w:gridCol')) as Element[]) : [];
  return cols.map((c) => parseInt(c.getAttribute('w:w') || '0', 10) || 0);
}

/** Column index and grid span of a cell within its row. */
export function spanOf(tc: Element): { col: number; span: number } {
  const tr = closest(tc, 'w:tr');
  if (!tr) return { col: 0, span: 1 };
  const cells = Array.from(tr.childNodes).filter(
    (n) => (n as Element).nodeName === 'w:tc',
  ) as Element[];
  let col = 0;
  for (const c of cells) {
    const gs = c.getElementsByTagName('w:gridSpan')[0] as Element | undefined;
    const s = gs ? parseInt(gs.getAttribute('w:val') || '1', 10) || 1 : 1;
    if (c === tc) return { col, span: s };
    col += s;
  }
  return { col, span: 1 };
}

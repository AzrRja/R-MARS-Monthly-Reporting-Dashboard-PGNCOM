// @ts-nocheck
import * as fs from 'fs';
import * as crypto from 'crypto';
import PizZip from 'pizzip';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';

export type TemplateInventory = {
  hash: string;
  docXmlSize: number;
  tblCount: number;
  tblRowCounts: number[];
  sectCount: number;
  pbCount: number;
  mediaCount: number;
  headerCount: number;
  footerCount: number;
  partsTotal: number;
  tblGrids: { idx: number; gridCols: number; widths: string[] }[];
  t5: { gridCols: number; widths: string[]; gridSpan: string[]; vMerge: number } | null;
};

export class DocxTemplateService {
  static readonly TEMPLATE_PATH =
    process.env.TEMPLATE_PATH ||
    'C:/R-MARS/new template/MONTHLY REPORT Template.docx';

  loadZip(): { zip: PizZip; hash: string; buf: Buffer } {
    const buf = fs.readFileSync(DocxTemplateService.TEMPLATE_PATH);
    const hash = crypto.createHash('sha256').update(buf).digest('hex');
    const zip = new PizZip(buf);
    return { zip, hash, buf };
  }

  getDocXml(zip: PizZip): string {
    const f = zip.file('word/document.xml');
    if (!f) throw new Error('document.xml not found');
    return f.asText();
  }

  inventory(): TemplateInventory {
    const { zip, hash } = this.loadZip();
    const docXml = this.getDocXml(zip);
    const tblCount = (docXml.match(/<w:tbl\b/g) || []).length;
    const sectCount = (docXml.match(/<w:sectPr\b/g) || []).length;
    const pbCount = (docXml.match(/w:type="page"/g) || []).length;
    const parts = Object.keys((zip as any).files);
    const tblGrids = [...docXml.matchAll(/<w:tblGrid>([\s\S]*?)<\/w:tblGrid>/g)].map((m, idx) => {
      const cols = [...m[0].matchAll(/w:w="([^"]+)"/g)].map(x => x[1]);
      return { idx, gridCols: cols.length, widths: cols };
    });
    const tblRows = [...docXml.matchAll(/<w:tbl\b[\s\S]*?<\/w:tbl>/g)].map(t => (t[0].match(/<w:tr\b/g) || []).length);
    const mediaCount = parts.filter(p => p.startsWith('word/media/')).length;
    const headerCount = parts.filter(p => p.includes('header')).length;
    const footerCount = parts.filter(p => p.includes('footer')).length;
    const t5Grid = tblGrids.find(g => g.gridCols === 16);
    let t5: TemplateInventory['t5'] = null;
    if (t5Grid) {
      const t5Xml = docXml.match(/<w:tbl\b[\s\S]*?<\/w:tbl>/g)?.[5] || '';
      const gridSpan = [...t5Xml.matchAll(/w:gridSpan[^>]*w:val="(\d+)"/g)].map(m => m[1]);
      const vMerge = (t5Xml.match(/<w:vMerge/g) || []).length;
      t5 = { gridCols: t5Grid.gridCols, widths: t5Grid.widths, gridSpan, vMerge };
    }
    return { hash, docXmlSize: docXml.length, tblCount, tblRowCounts: tblRows, sectCount, pbCount, mediaCount, headerCount, footerCount, partsTotal: parts.length, tblGrids, t5 };
  }

  parseDocXml(docXml: string): Document {
    return new DOMParser().parseFromString(docXml, 'text/xml');
  }

  serializeDocXml(doc: Document): string {
    return new XMLSerializer().serializeToString(doc);
  }

  findTablesByGridCols(doc: Document, gridCols: number): Element[] {
    const tbls = Array.from(doc.getElementsByTagName('w:tbl')) as Element[];
    return tbls.filter(tbl => {
      const grid = tbl.getElementsByTagName('w:tblGrid')[0];
      if (!grid) return false;
      const cols = grid.getElementsByTagName('w:gridCol');
      return cols.length === gridCols;
    });
  }

  findTableBySignature(doc: Document, gridCols: number, expectedRows: number): Element | null {
    const cands = this.findTablesByGridCols(doc, gridCols);
    const rowCount = (tbl: Element): number => {
      const rows = Array.from(tbl.childNodes).filter(n => (n as Element).nodeName === 'w:tr') as Element[];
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
      if (c >= expectedRows && c < bestCount) { best = tbl; bestCount = c; }
    }
    return best || cands[0] || null;
  }

  private walkEls(root: Element, cb: (el: Element) => void) {
    cb(root);
    const kids = root.childNodes;
    for (let i = 0; i < kids.length; i++) {
      const k = kids[i] as Element;
      if (k && k.nodeType === 1) this.walkEls(k, cb);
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
  ensureDataRows(tbl: Element, headerRows: number, footerRows: number, needDataRows: number): Element[] {
    const all = Array.from(tbl.childNodes).filter(n => (n as Element).nodeName === 'w:tr') as Element[];
    const dataEnd = footerRows > 0 ? all.length - footerRows : all.length;
    const data = all.slice(headerRows, dataEnd);
    if (needDataRows < 1 || data.length >= needDataRows) return data;
    if (data.length === 0) throw new Error('ensureDataRows: no prototype data row to clone');
    const doc = tbl.ownerDocument!;
    const usedIds = new Set<number>();
    const usedPara = new Set<string>();
    this.walkEls(doc.documentElement as Element, el => {
      if (el.nodeName === 'w:id') {
        const v = parseInt(el.getAttribute('w:val') || '', 10);
        if (!isNaN(v)) usedIds.add(v);
      }
      const p = el.getAttribute && el.getAttribute('w14:paraId');
      if (p) usedPara.add(p);
    });
    let nextId = 100001;
    const freshId = (): string => { while (usedIds.has(nextId)) nextId++; const v = nextId++; usedIds.add(v); return String(v); };
    let nextPara = 0x100000;
    const freshPara = (): string => {
      let h: string;
      do { h = 'EE' + (nextPara++).toString(16).toUpperCase().padStart(6, '0'); } while (usedPara.has(h));
      usedPara.add(h);
      return h;
    };
    const proto = data[data.length - 1];
    const anchor = footerRows > 0 ? all[all.length - footerRows] : null;
    const out = [...data];
    while (out.length < needDataRows) {
      const clone = proto.cloneNode(true) as Element;
      this.walkEls(clone, el => {
        if (el.nodeName === 'w:id') el.setAttribute('w:val', freshId());
        if (el.getAttribute && el.getAttribute('w14:paraId')) el.setAttribute('w14:paraId', freshPara());
      });
      tbl.insertBefore(clone, anchor);
      out.push(clone);
    }
    return out;
  }

  private findDeepTc(cellOrSdt: Element): Element | null {
    if (cellOrSdt.nodeName === 'w:tc') return cellOrSdt;
    const tcs = cellOrSdt.getElementsByTagName('w:tc');
    return (tcs[0] as Element) || null;
  }

  setCellText(cellOrSdt: Element, text: string, opts?: { compactDate?: boolean; isNumberCell?: boolean }) {
    const tc = this.findDeepTc(cellOrSdt);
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
    Array.from(p.childNodes).forEach(n => p.removeChild(n));
    if (origPPr) {
      // If setting explicit number text or number cell, strip any w:numPr and w:pStyle="ListParagraph"
      // to avoid double numbering with Word's native list numbering!
      if (opts?.isNumberCell) {
        const numPr = origPPr.getElementsByTagName('w:numPr')[0];
        if (numPr) origPPr.removeChild(numPr);
        const pStyle = origPPr.getElementsByTagName('w:pStyle')[0];
        if (pStyle && pStyle.getAttribute('w:val') === 'ListParagraph') {
          origPPr.removeChild(pStyle);
        }
        let jc = origPPr.getElementsByTagName('w:jc')[0];
        if (!jc) {
          jc = doc.createElement('w:jc');
          origPPr.appendChild(jc);
        }
        jc.setAttribute('w:val', 'center');
      }
      p.appendChild(origPPr);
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
    if (opts?.compactDate) {
      // DD/MM/YYYY at template 10pt overflows the ~0.84" date columns and wraps
      // mid-year ("09/09/202 6"). Shrink to 8pt + noWrap so it fits one line.
      // Structure (grid/widths/borders) is untouched — run-level styling only.
      let rPr = r.getElementsByTagName('w:rPr')[0] as Element | undefined;
      if (!rPr) { rPr = doc.createElement('w:rPr'); r.appendChild(rPr); }
      const setSz = (tag: string) => {
        let el = rPr!.getElementsByTagName(tag)[0] as Element | undefined;
        if (!el) { el = doc.createElement(tag); rPr!.appendChild(el); }
        el.setAttribute('w:val', '16');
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
        if (!spacing) { spacing = doc.createElement('w:spacing'); pPr.appendChild(spacing); }
        spacing.setAttribute('w:after', '0');
        spacing.setAttribute('w:line', '240');
        spacing.setAttribute('w:lineRule', 'auto');
      }
    }
  }

  clearCell(cellOrSdt: Element) {
    // EMPTY-REPORT RULE: replace an SDT-wrapped cell (or plain cell) with a plain
    // empty w:tc that keeps the original w:tcPr (widths/alignment/shading) and an
    // empty paragraph. This removes SDT date defaults (e.g. 2025-02-20) and
    // placeholder ghost text (Tanggal/Alias/...) without touching table geometry.
    const doc = (cellOrSdt as any).ownerDocument as Document;
    const tc = this.findDeepTc(cellOrSdt);
    if (!tc) return;
    const tcPr = tc.getElementsByTagName('w:tcPr')[0]?.cloneNode(true) as Element | undefined;
    const parent = cellOrSdt.parentNode!;
    const fresh = doc.createElement('w:tc');
    if (tcPr) fresh.appendChild(tcPr);
    const p = doc.createElement('w:p');
    fresh.appendChild(p);
    parent.replaceChild(fresh, cellOrSdt);
  }

  clearSdtToText(sdt: Element, text: string) {
    const tc = this.findDeepTc(sdt);
    if (!tc) return;
    const doc = tc.ownerDocument!;
    const tcPr = tc.getElementsByTagName('w:tcPr')[0]?.cloneNode(true) as Element | undefined;
    const firstR = tc.getElementsByTagName('w:r')[0] as Element | undefined;
    const protoRPr = firstR?.getElementsByTagName('w:rPr')[0]?.cloneNode(true) as Element | undefined;
    const parent = sdt.parentNode!;
    const fresh = doc.createElement('w:tc');
    if (tcPr) fresh.appendChild(tcPr);
    const p = doc.createElement('w:p');
    fresh.appendChild(p);
    const r = doc.createElement('w:r');
    if (protoRPr) r.appendChild(protoRPr.cloneNode(true));
    const t = doc.createElement('w:t');
    t.setAttribute('xml:space', 'preserve');
    t.textContent = text;
    r.appendChild(t);
    p.appendChild(r);
    parent.replaceChild(fresh, sdt);
  }

  setCellTextMultiline(cellOrSdt: Element, text: string) {
    const tc = this.findDeepTc(cellOrSdt);
    if (!tc) return;
    if (cellOrSdt.nodeName === 'w:sdt' && cellOrSdt.parentNode) {
      cellOrSdt.parentNode.replaceChild(tc, cellOrSdt);
    }
    let p = tc.getElementsByTagName('w:p')[0] as Element;
    if (!p) {
      p = tc.ownerDocument!.createElement('w:p');
      tc.appendChild(p);
    }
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
        colorEl = tc.ownerDocument!.createElement('w:color');
        protoRPr.appendChild(colorEl);
      }
      colorEl.setAttribute('w:val', '000000');
    }
    const lines = text.split(/\r?\n/);
    Array.from(p.childNodes).forEach(n => p.removeChild(n));
    lines.forEach((line, idx) => {
      if (idx > 0) {
        const brR = tc.ownerDocument!.createElement('w:r');
        const br = tc.ownerDocument!.createElement('w:br');
        brR.appendChild(br);
        p.appendChild(brR);
      }
      const r = protoR ? protoR.cloneNode(true) as Element : tc.ownerDocument!.createElement('w:r');
      Array.from(r.getElementsByTagName('w:t')).forEach(n => n.parentNode?.removeChild(n));
      Array.from(r.getElementsByTagName('w:rPr')).forEach(n => n.parentNode?.removeChild(n));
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

  setSdtCheckbox(sdt: Element, checked: boolean) {
    // T.7 §10–§11 ROOT-CAUSE FIX: Word/LibreOffice render the VISIBLE sym glyph
    // inside w:sdtContent, not the w14:checked flag. The flag alone was set, so
    // generated DOCX always showed the unchecked glyph (F0A8). Both must flip:
    // checked: flag=1 + sym F0FE (checkedState 00FE / Wingdings), unchecked:
    // flag=0 + sym F0A8 (uncheckedState 00A8 / Wingdings). Geometry untouched.
    const pr = Array.from(sdt.childNodes).find(n => (n as Element).nodeName === 'w:sdtPr') as Element;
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

  getLogicalCells(tr: Element): Element[] {
    return Array.from(tr.childNodes).filter(n => {
      const name = (n as Element).nodeName;
      return name === 'w:tc' || name === 'w:sdt';
    }) as Element[];
  }

  // T.7.1 — no-silent-loss guard: the rendered alias column must contain
  // EXACTLY the expected device aliases (multiset compare — catches missing
  // AND duplicated rows, not just row counts). Header/total rows are excluded
  // via headerRows/footerRows. Surplus-cleared rows (empty alias) are ignored.
  verifyRenderedDevices(tbl: Element, headerRows: number, footerRows: number, expectedAliases: string[], sectionLabel: string): void {
    const all = Array.from(tbl.childNodes).filter(n => (n as Element).nodeName === 'w:tr') as Element[];
    const dataEnd = footerRows > 0 ? all.length - footerRows : all.length;
    const data = all.slice(headerRows, dataEnd);
    const rendered = data
      .map(tr => this.getCellText(this.getLogicalCells(tr)[1]).trim())
      .filter(t => t !== '');
    const norm = (xs: string[]) => [...xs].sort();
    const exp = norm(expectedAliases.map(a => (a ?? '').trim()));
    const got = norm(rendered);
    const same = exp.length === got.length && exp.every((v, i) => v === got[i]);
    if (!same) {
      throw new Error(
        `DOCX device row count mismatch for section ${sectionLabel}: expected ${exp.length}, rendered ${got.length}.` +
        (exp.length === got.length ? ' (duplicate/missing alias)' : ''),
      );
    }
  }

  getCellText(cellOrSdt: Element): string {
    const tc = this.findDeepTc(cellOrSdt);
    if (!tc) return '';
    return Array.from(tc.getElementsByTagName('w:t')).map(n => n.textContent || '').join('');
  }

  // T.7 §1: canonical cover. {JUDUL REPORT} -> server title (read-only),
  // Area {Daerah} -> canonical area display. Paragraph structure, fonts,
  // alignment, sizes untouched — only run text replaced.
  updateCoverParagraphs(doc: Document, title: string, areaDisplay: string) {
    const paras = Array.from(doc.getElementsByTagName('w:p')) as Element[];
    for (const p of paras) {
      const ts = Array.from(p.getElementsByTagName('w:t')) as Element[];
      if (ts.length === 0) continue;
      const joined = ts.map(t => t.textContent || '').join('');
      if (joined === '{JUDUL REPORT}') {
        const owner = p.ownerDocument!;
        const firstR = p.getElementsByTagName('w:r')[0] as Element | undefined;
        const protoRPr = firstR?.getElementsByTagName('w:rPr')[0]?.cloneNode(true) as Element | undefined;
        Array.from(p.childNodes).forEach(n => p.removeChild(n));
        const pPr = owner.createElement('w:pPr');
        const jc = owner.createElement('w:jc');
        jc.setAttribute('w:val', 'center');
        pPr.appendChild(jc);
        p.appendChild(pPr);
        const r = owner.createElement('w:r');
        if (protoRPr) r.appendChild(protoRPr);
        const t = owner.createElement('w:t');
        t.setAttribute('xml:space', 'preserve');
        t.textContent = title;
        r.appendChild(t);
        p.appendChild(r);
      } else if (joined.replace(/^Area\s+/, '') === '{Daerah}' || joined.includes('{Daerah}')) {
        // Template form: "Area " run + "{Daerah}" run — keep both runs'
        // styling, replace text in place so Area-heading geometry is intact.
        for (const t of ts) {
          if ((t.textContent || '').includes('{Daerah}')) {
            t.textContent = (t.textContent || '').replace('{Daerah}', areaDisplay);
          }
        }
      }
    }
  }

  // T.7 §1b: the template bakes static "AREA LAMPUNG" into two 2.x section
  // headings ("PREVENTIVE DAN CORRECTIVE MAINTENANCE AREA LAMPUNG" and
  // "Device Management ... AREA LAMPUNG"). Replace the area token with the
  // report's own area (uppercased), run text in place — paragraph structure,
  // fonts, alignment untouched. 1.x sample tables are intentionally left
  // verbatim as template fidelity (out of scope).
  updateSectionAreaHeadings(doc: Document, areaCode: string) {
    const areaUpper = String(areaCode || '').trim().toUpperCase();
    if (!areaUpper) return;
    const paras = Array.from(doc.getElementsByTagName('w:p')) as Element[];
    for (const p of paras) {
      const ts = Array.from(p.getElementsByTagName('w:t')) as Element[];
      if (ts.length === 0) continue;
      const joined = ts.map(t => t.textContent || '').join('');
      const isMaintenanceHeading = /PREVENTIVE DAN CORRECTIVE MAINTENANCE AREA/i.test(joined);
      const isDeviceMgmtHeading = /Device Management.*AREA/i.test(joined);
      if (!isMaintenanceHeading && !isDeviceMgmtHeading) continue;
      for (const t of ts) {
        const cur = t.textContent || '';
        if (/LAMPUNG/.test(cur)) t.textContent = cur.replace(/LAMPUNG/g, areaUpper);
      }
    }
  }

  updatePeriodeParagraph(doc: Document, periodLabel: string) {
    const paras = Array.from(doc.getElementsByTagName('w:p')) as Element[];
    for (const p of paras) {
      const txt = Array.from(p.getElementsByTagName('w:t')).map(n => n.textContent || '').join('');
      if (!txt.includes('Periode:')) continue;
      // The template builds this line from 6 dropDownList content controls
      // (day/month/year x2). Emptying their text nodes (old behavior) leaves
      // dead form controls that LibreOffice renders as scrollable fields.
      // Fix: unwrap every w:sdt into its content runs, then collapse to one
      // plain centered run — same paragraph, same geometry, no controls.
      const owner = p.ownerDocument!;
      const sdts = Array.from(p.getElementsByTagName('w:sdt')) as Element[];
      for (const sdt of sdts) {
        const content = sdt.getElementsByTagName('w:sdtContent')[0] as Element | undefined;
        const runs = content ? Array.from(content.getElementsByTagName('w:r')) as Element[] : [];
        const parent = sdt.parentNode!;
        for (const r of runs) parent.insertBefore(r.cloneNode(true), sdt);
        parent.removeChild(sdt);
      }
      const firstR = p.getElementsByTagName('w:r')[0] as Element | undefined;
      const protoRPr = firstR?.getElementsByTagName('w:rPr')[0]?.cloneNode(true) as Element | undefined;
      Array.from(p.childNodes).forEach(n => p.removeChild(n));
      const pPr = owner.createElement('w:pPr');
      const jc = owner.createElement('w:jc');
      jc.setAttribute('w:val', 'center');
      pPr.appendChild(jc);
      p.appendChild(pPr);
      const r = owner.createElement('w:r');
      if (protoRPr) r.appendChild(protoRPr);
      const t = owner.createElement('w:t');
      t.setAttribute('xml:space', 'preserve');
      t.textContent = `Periode: ${periodLabel}`;
      r.appendChild(t);
      p.appendChild(r);
      break;
    }
  }

  // Clear unpopulated SDT placeholders and trim trailing empty paragraphs.
  // Template fidelity is preserved: SDT container geometry remains intact,
  // but showingPlcHdr and default prompt text ("Click or tap here to enter text.")
  // are cleared so generated reports never show Word placeholder prompts.
  // Trailing empty spacer paragraphs after the final attachment (Picture 1)
  // are trimmed to prevent accidental trailing blank pages.
  cleanPlaceholdersAndTrailingSpacers(doc: Document) {
    const sdts = Array.from(doc.getElementsByTagName('w:sdt')) as Element[];
    for (const sdt of sdts) {
      const pr = Array.from(sdt.childNodes).find(n => (n as Element).nodeName === 'w:sdtPr') as Element | undefined;
      const plc = pr ? Array.from(pr.childNodes).find(n => (n as Element).nodeName === 'w:showingPlcHdr') as Element | undefined : undefined;
      const placeholder = pr ? Array.from(pr.childNodes).find(n => (n as Element).nodeName === 'w:placeholder') as Element | undefined : undefined;
      const ts = Array.from(sdt.getElementsByTagName('w:t')) as Element[];
      const fullTxt = ts.map(t => t.textContent || '').join('');
      if (fullTxt.includes('Click or tap here to enter text.')) {
        if (pr && plc) pr.removeChild(plc);
        if (pr && placeholder) pr.removeChild(placeholder);
        for (const t of ts) {
          if ((t.textContent || '').includes('Click or tap here to enter text.')) {
            t.textContent = '';
          }
        }
      } else if (fullTxt.trim().length > 0) {
        if (pr && plc) pr.removeChild(plc);
        if (pr && placeholder) pr.removeChild(placeholder);
      }
    }

    // Trim excessive trailing spacer paragraphs after the final drawing in Section 3
    const body = doc.getElementsByTagName('w:body')[0];
    if (body) {
      const children = Array.from(body.childNodes).filter(n => (n as Element).nodeType === 1) as Element[];
      let finalDrawingIdx = -1;
      for (let i = children.length - 1; i >= 0; i--) {
        if (children[i].getElementsByTagName('w:drawing').length > 0) {
          finalDrawingIdx = i;
          break;
        }
      }
      if (finalDrawingIdx !== -1) {
        // Remove empty paragraphs after the final drawing
        for (let i = finalDrawingIdx + 1; i < children.length; i++) {
          const el = children[i];
          if (el.nodeName === 'w:sectPr') continue;
          const txt = Array.from(el.getElementsByTagName('w:t')).map(t => t.textContent || '').join('');
          const drawings = el.getElementsByTagName('w:drawing');
          if (!txt.trim() && drawings.length === 0) {
            body.removeChild(el);
          }
        }
      }
    }
  }
}

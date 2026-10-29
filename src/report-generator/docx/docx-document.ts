/** Document-wide rewrites: typography, cover/area/periode, placeholder cleanup, guards. */
import type { Document, Element } from '@xmldom/xmldom';
import { getCellText } from './docx-cell';
import { getLogicalCells } from './docx-table';

/**
 * R-01-7 Task E: one type family for all table content. The master mixes
 * Aptos, Aptos Narrow, Aptos Display, theme fonts and (T7) inherited Times
 * New Roman. Sizes are left alone here — header sizes are owned by
 * normalizeTableHeader. Paragraph/heading styles outside tables untouched.
 */
export function applyTableTypography(doc: Document): void {
  const tables = Array.from(doc.getElementsByTagName('w:tbl')) as Element[];
  for (const tbl of tables) {
    const rPrs = [
      ...(Array.from(tbl.getElementsByTagName('w:r')) as Element[]).map((r) =>
        Array.from(r.childNodes).find((n) => (n as Element).nodeName === 'w:rPr') as Element | undefined,
      ),
      // Paragraph-mark runs (w:pPr > w:rPr) also carry a font; normalise them
      // so an empty cell's line height matches its neighbours.
      ...(Array.from(tbl.getElementsByTagName('w:pPr')) as Element[]).map(
        (p) => (p.getElementsByTagName('w:rPr')[0] as Element | undefined) ?? null,
      ),
    ];
    for (const found of rPrs) {
      if (!found) continue;
      const rPr = found;
      let fonts = Array.from(rPr.childNodes).find(
        (n) => (n as Element).nodeName === 'w:rFonts',
      ) as Element | undefined;
      if (!fonts) {
        fonts = doc.createElement('w:rFonts');
        // OOXML rPr order: rStyle, rFonts, b, bCs, i, ... — insert after rStyle.
        const rStyle = Array.from(rPr.childNodes).find(
          (n) => (n as Element).nodeName === 'w:rStyle',
        ) as Element | undefined;
        if (rStyle?.nextSibling) rPr.insertBefore(fonts, rStyle.nextSibling);
        else rPr.appendChild(fonts);
      }
      fonts.setAttribute('w:ascii', 'Aptos');
      fonts.setAttribute('w:hAnsi', 'Aptos');
      for (const attr of ['w:asciiTheme', 'w:hAnsiTheme']) {
        if (fonts.getAttribute(attr)) fonts.removeAttribute(attr);
      }
    }
  }
}

// T.7 §1: canonical cover. {JUDUL REPORT} -> server title (read-only),
// Area {Daerah} -> canonical area display. Paragraph structure, fonts,
// alignment, sizes untouched — only run text replaced.
export function updateCoverParagraphs(doc: Document, title: string, areaDisplay: string): void {
  const paras = Array.from(doc.getElementsByTagName('w:p')) as Element[];
  for (const p of paras) {
    const ts = Array.from(p.getElementsByTagName('w:t')) as Element[];
    if (ts.length === 0) continue;
    const joined = ts.map((t) => t.textContent || '').join('');
    if (joined === '{JUDUL REPORT}') {
      const owner = p.ownerDocument!;
      const firstR = p.getElementsByTagName('w:r')[0] as Element | undefined;
      const protoRPr = firstR?.getElementsByTagName('w:rPr')[0]?.cloneNode(true) as Element | undefined;
      Array.from(p.childNodes).forEach((n) => p.removeChild(n));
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
export function updateSectionAreaHeadings(doc: Document, areaCode: string): void {
  const areaUpper = String(areaCode || '').trim().toUpperCase();
  if (!areaUpper) return;
  const paras = Array.from(doc.getElementsByTagName('w:p')) as Element[];
  for (const p of paras) {
    const ts = Array.from(p.getElementsByTagName('w:t')) as Element[];
    if (ts.length === 0) continue;
    const joined = ts.map((t) => t.textContent || '').join('');
    const isMaintenanceHeading = /PREVENTIVE DAN CORRECTIVE MAINTENANCE AREA/i.test(joined);
    const isDeviceMgmtHeading = /Device Management.*AREA/i.test(joined);
    if (!isMaintenanceHeading && !isDeviceMgmtHeading) continue;
    for (const t of ts) {
      const cur = t.textContent || '';
      if (/LAMPUNG/.test(cur)) t.textContent = cur.replace(/LAMPUNG/g, areaUpper);
    }
  }
}

export function updatePeriodeParagraph(doc: Document, periodLabel: string): void {
  const paras = Array.from(doc.getElementsByTagName('w:p')) as Element[];
  for (const p of paras) {
    const txt = Array.from(p.getElementsByTagName('w:t')).map((n) => n.textContent || '').join('');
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
      const runs = content ? (Array.from(content.getElementsByTagName('w:r')) as Element[]) : [];
      const parent = sdt.parentNode!;
      for (const r of runs) parent.insertBefore(r.cloneNode(true), sdt);
      parent.removeChild(sdt);
    }
    const firstR = p.getElementsByTagName('w:r')[0] as Element | undefined;
    const protoRPr = firstR?.getElementsByTagName('w:rPr')[0]?.cloneNode(true) as Element | undefined;
    Array.from(p.childNodes).forEach((n) => p.removeChild(n));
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
export function cleanPlaceholdersAndTrailingSpacers(doc: Document): void {
  const sdts = Array.from(doc.getElementsByTagName('w:sdt')) as Element[];
  for (const sdt of sdts) {
    const pr = Array.from(sdt.childNodes).find((n) => (n as Element).nodeName === 'w:sdtPr') as
      | Element
      | undefined;
    const plc = pr
      ? (Array.from(pr.childNodes).find((n) => (n as Element).nodeName === 'w:showingPlcHdr') as
          | Element
          | undefined)
      : undefined;
    const placeholder = pr
      ? (Array.from(pr.childNodes).find((n) => (n as Element).nodeName === 'w:placeholder') as
          | Element
          | undefined)
      : undefined;
    const ts = Array.from(sdt.getElementsByTagName('w:t')) as Element[];
    const fullTxt = ts.map((t) => t.textContent || '').join('');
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
    const children = Array.from(body.childNodes).filter((n) => (n as Element).nodeType === 1) as Element[];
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
        const txt = Array.from(el.getElementsByTagName('w:t')).map((t) => t.textContent || '').join('');
        const drawings = el.getElementsByTagName('w:drawing');
        if (!txt.trim() && drawings.length === 0) {
          body.removeChild(el);
        }
      }
    }
  }
}

// T.7.1 — no-silent-loss guard: the rendered alias column must contain
// EXACTLY the expected device aliases (multiset compare — catches missing
// AND duplicated rows, not just row counts). Header/total rows are excluded
// via headerRows/footerRows. Surplus-cleared rows (empty alias) are ignored.
export function verifyRenderedDevices(
  tbl: Element,
  headerRows: number,
  footerRows: number,
  expectedAliases: string[],
  sectionLabel: string,
): void {
  const all = Array.from(tbl.childNodes).filter((n) => (n as Element).nodeName === 'w:tr') as Element[];
  const dataEnd = footerRows > 0 ? all.length - footerRows : all.length;
  const data = all.slice(headerRows, dataEnd);
  const rendered = data
    .map((tr) => getCellText(getLogicalCells(tr)[1]).trim())
    .filter((t) => t !== '');
  const norm = (xs: string[]) => [...xs].sort();
  const exp = norm(expectedAliases.map((a) => (a ?? '').trim()));
  const got = norm(rendered);
  const same = exp.length === got.length && exp.every((v, i) => v === got[i]);
  if (!same) {
    throw new Error(
      `DOCX device row count mismatch for section ${sectionLabel}: expected ${exp.length}, rendered ${got.length}.` +
        (exp.length === got.length ? ' (duplicate/missing alias)' : ''),
    );
  }
}

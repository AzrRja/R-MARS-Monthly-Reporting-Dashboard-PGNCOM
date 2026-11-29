/**
 * Phase 2D-B compatibility facade.
 *
 * The implementation now lives in `src/report-generator/docx/`:
 *   docx-package.ts        template/ZIP/XML IO + inventory
 *   docx-table.ts          table discovery, row expansion, cell traversal
 *   docx-cell.ts           cell text writers
 *   docx-header-layout.ts  header measurement, wrapping, font shrink
 *   docx-document.ts       document-wide rewrites + render guards
 *
 * Public methods and signatures are unchanged so section services, the
 * generator, the template registry/controller, and the specs keep working.
 */
import PizZip from 'pizzip';
import type { Document, Element } from '@xmldom/xmldom';
import {
  TEMPLATE_PATH,
  TemplateInventory,
  getDocXml,
  inventory,
  parseDocXml,
  readPackage,
  serializeDocXml,
} from './docx/docx-package';
import {
  closest,
  ensureDataRows,
  findDeepTc,
  findTableBySignature,
  findTablesByGridCols,
  getLogicalCells,
  gridWidths,
  spanOf,
} from './docx/docx-table';
import {
  clearCell,
  clearSdtToText,
  getCellText,
  setCellText,
  setCellTextMultiline,
  setSdtCheckbox,
} from './docx/docx-cell';
import {
  APTOS_BOLD_10PT,
  getSectionTextWidthTwips,
  headerCellLabel,
  indentTwips,
  marginTwips,
  normalizeAllTableHeaders,
  normalizeHeaderCellParagraphs,
  normalizeTableHeader,
  reflowHeaderCell,
  setHeaderCellLabel,
  textWidthPt,
} from './docx/docx-header-layout';
import {
  applyTableTypography,
  cleanPlaceholdersAndTrailingSpacers,
  updateCoverParagraphs,
  updateSectionAreaHeadings,
  updatePeriodeParagraph,
  updateSectionNotes,
  verifyRenderedDevices,
} from './docx/docx-document';

export type { TemplateInventory };

export class DocxTemplateService {
  static readonly TEMPLATE_PATH = TEMPLATE_PATH;
  static readonly APTOS_BOLD_10PT = APTOS_BOLD_10PT;

  loadZip(): { zip: PizZip; hash: string; buf: Buffer } {
    return readPackage();
  }

  getDocXml(zip: PizZip): string {
    return getDocXml(zip);
  }

  inventory(): TemplateInventory {
    return inventory();
  }

  parseDocXml(docXml: string): Document {
    return parseDocXml(docXml);
  }

  serializeDocXml(doc: Document): string {
    return serializeDocXml(doc);
  }

  findTablesByGridCols(doc: Document, gridCols: number): Element[] {
    return findTablesByGridCols(doc, gridCols);
  }

  findTableBySignature(doc: Document, gridCols: number, expectedRows: number): Element | null {
    return findTableBySignature(doc, gridCols, expectedRows);
  }

  ensureDataRows(tbl: Element, headerRows: number, footerRows: number, needDataRows: number): Element[] {
    return ensureDataRows(tbl, headerRows, footerRows, needDataRows);
  }

  /** Was private; section-27 reaches it through the facade (kept public for compatibility). */
  findDeepTc(cellOrSdt: Element): Element | null {
    return findDeepTc(cellOrSdt);
  }

  /** Nearest ancestor with the given node name. */
  closest(el: Element | null, name: string): Element | null {
    return closest(el, name);
  }

  setCellText(cellOrSdt: Element, text: string, opts?: { compactDate?: boolean; isNumberCell?: boolean; center?: boolean }) {
    return setCellText(cellOrSdt, text, opts);
  }

  clearCell(cellOrSdt: Element) {
    return clearCell(cellOrSdt);
  }

  clearSdtToText(sdt: Element, text: string) {
    return clearSdtToText(sdt, text);
  }

  normalizeHeaderCellParagraphs(cellOrSdt: Element) {
    return normalizeHeaderCellParagraphs(cellOrSdt);
  }

  textWidthPt(text: string, pt: number): number {
    return textWidthPt(text, pt);
  }

  getSectionTextWidthTwips(tbl: Element): number {
    return getSectionTextWidthTwips(tbl);
  }

  gridWidths(tbl: Element): number[] {
    return gridWidths(tbl);
  }

  spanOf(tc: Element): { col: number; span: number } {
    return spanOf(tc);
  }

  marginTwips(tbl: Element | null, tc: Element): number {
    return marginTwips(tbl, tc);
  }

  indentTwips(tc: Element): number {
    return indentTwips(tc);
  }

  reflowHeaderCell(cellOrSdt: Element, label: string): void {
    return reflowHeaderCell(cellOrSdt, label);
  }

  headerCellLabel(cellOrSdt: Element): string {
    return headerCellLabel(cellOrSdt);
  }

  setHeaderCellLabel(cellOrSdt: Element, label: string): void {
    return setHeaderCellLabel(cellOrSdt, label);
  }

  normalizeTableHeader(tbl: Element): void {
    return normalizeTableHeader(tbl);
  }

  normalizeAllTableHeaders(doc: Document): void {
    return normalizeAllTableHeaders(doc);
  }

  applyTableTypography(doc: Document): void {
    return applyTableTypography(doc);
  }

  setCellTextMultiline(cellOrSdt: Element, text: string, opts?: { center?: boolean }) {
    return setCellTextMultiline(cellOrSdt, text, opts);
  }

  setSdtCheckbox(sdt: Element, checked: boolean) {
    return setSdtCheckbox(sdt, checked);
  }

  getLogicalCells(tr: Element): Element[] {
    return getLogicalCells(tr);
  }

  verifyRenderedDevices(tbl: Element, headerRows: number, footerRows: number, expectedAliases: string[], sectionLabel: string): void {
    return verifyRenderedDevices(tbl, headerRows, footerRows, expectedAliases, sectionLabel);
  }

  getCellText(cellOrSdt: Element): string {
    return getCellText(cellOrSdt);
  }

  updateCoverParagraphs(doc: Document, title: string, areaDisplay: string) {
    return updateCoverParagraphs(doc, title, areaDisplay);
  }

  updateSectionAreaHeadings(doc: Document, areaCode: string) {
    return updateSectionAreaHeadings(doc, areaCode);
  }

  updatePeriodeParagraph(doc: Document, periodLabel: string) {
    return updatePeriodeParagraph(doc, periodLabel);
  }

  updateSectionNotes(doc: Document, sectionNotes: Record<string, string>, totalSeconds?: number | null) {
    return updateSectionNotes(doc, sectionNotes, totalSeconds);
  }

  cleanPlaceholdersAndTrailingSpacers(doc: Document) {
    return cleanPlaceholdersAndTrailingSpacers(doc);
  }
}

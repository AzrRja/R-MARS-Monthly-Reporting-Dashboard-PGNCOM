import * as fs from 'fs';
import * as crypto from 'crypto';
import PizZip from 'pizzip';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import type { Document } from '@xmldom/xmldom';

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

/** Canonical template location; containers override with TEMPLATE_PATH. */
export const TEMPLATE_PATH =
  process.env.TEMPLATE_PATH ||
  'C:/R-MARS/new template/MONTHLY REPORT Template.docx';

export function readPackage(): { zip: PizZip; hash: string; buf: Buffer } {
  const buf = fs.readFileSync(TEMPLATE_PATH);
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  const zip = new PizZip(buf);
  return { zip, hash, buf };
}

export function getDocXml(zip: PizZip): string {
  const f = zip.file('word/document.xml');
  if (!f) throw new Error('document.xml not found');
  return f.asText();
}

export function parseDocXml(docXml: string): Document {
  return new DOMParser().parseFromString(docXml, 'text/xml');
}

export function serializeDocXml(doc: Document): string {
  return new XMLSerializer().serializeToString(doc);
}

export function inventory(): TemplateInventory {
  const { zip, hash } = readPackage();
  const docXml = getDocXml(zip);
  const tblCount = (docXml.match(/<w:tbl\b/g) || []).length;
  const sectCount = (docXml.match(/<w:sectPr\b/g) || []).length;
  const pbCount = (docXml.match(/w:type="page"/g) || []).length;
  const parts = Object.keys((zip as any).files);
  const tblGrids = [...docXml.matchAll(/<w:tblGrid>([\s\S]*?)<\/w:tblGrid>/g)].map((m, idx) => {
    const cols = [...m[0].matchAll(/w:w="([^"]+)"/g)].map((x) => x[1]);
    return { idx, gridCols: cols.length, widths: cols };
  });
  const tblRows = [...docXml.matchAll(/<w:tbl\b[\s\S]*?<\/w:tbl>/g)].map(
    (t) => (t[0].match(/<w:tr\b/g) || []).length,
  );
  const mediaCount = parts.filter((p) => p.startsWith('word/media/')).length;
  const headerCount = parts.filter((p) => p.includes('header')).length;
  const footerCount = parts.filter((p) => p.includes('footer')).length;
  const t5Grid = tblGrids.find((g) => g.gridCols === 16);
  let t5: TemplateInventory['t5'] = null;
  if (t5Grid) {
    const t5Xml = docXml.match(/<w:tbl\b[\s\S]*?<\/w:tbl>/g)?.[5] || '';
    const gridSpan = [...t5Xml.matchAll(/w:gridSpan[^>]*w:val="(\d+)"/g)].map((m) => m[1]);
    const vMerge = (t5Xml.match(/<w:vMerge/g) || []).length;
    t5 = { gridCols: t5Grid.gridCols, widths: t5Grid.widths, gridSpan, vMerge };
  }
  return {
    hash,
    docXmlSize: docXml.length,
    tblCount,
    tblRowCounts: tblRows,
    sectCount,
    pbCount,
    mediaCount,
    headerCount,
    footerCount,
    partsTotal: parts.length,
    tblGrids,
    t5,
  };
}

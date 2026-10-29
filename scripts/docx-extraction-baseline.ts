// Phase 2D-B regression harness (read-only against the canonical template).
// Usage: npx ts-node -T scripts/docx-extraction-baseline.ts <out.json>
// Writes only the requested JSON file; never touches C:\R-MARS\generated.
// @ts-nocheck
import * as crypto from 'crypto';
import * as fs from 'fs';
import PizZip from 'pizzip';
import { DocxTemplateService } from '../src/report-generator/docx-template.service';
import { Section21Service } from '../src/report-generator/section/section-21.service';
import { Section22Service } from '../src/report-generator/section/section-22.service';
import { Section23Service } from '../src/report-generator/section/section-23.service';
import { Section24Service } from '../src/report-generator/section/section-24.service';
import { Section25Service } from '../src/report-generator/section/section-25.service';
import { Section26Service } from '../src/report-generator/section/section-26.service';
import { Section27Service } from '../src/report-generator/section/section-27.service';

const sha = (b: Buffer | string) => crypto.createHash('sha256').update(b).digest('hex');

const devices = [
  { aliasRaw: 'MEDAN-01', subscribeNumberRaw: '81230000001' },
  { aliasRaw: 'MEDAN-02', subscribeNumberRaw: '81230000002' },
  { aliasRaw: 'MEDAN-03', subscribeNumberRaw: '81230000003' },
  { aliasRaw: 'MEDAN-04', subscribeNumberRaw: '81230000004' },
];

const s21Rows = devices.map((d, i) => ({
  aliasRaw: d.aliasRaw,
  plannedCurrent: `0${i + 1}/09/2026`,
  realizedCurrent: `0${i + 1}/09/2026`,
  description: `Preventive check ${i + 1}\nsecond line`,
  plannedNext: `0${i + 1}/10/2026`,
}));

const s22Rows = devices.map((d, i) => ({
  aliasRaw: d.aliasRaw,
  subscribeNumber: d.subscribeNumberRaw,
  displayValue: `0${i}:1${i}:3${i}`,
}));

const s23Rows = devices.map((d, i) => ({
  aliasRaw: d.aliasRaw,
  lastCheckedRaw: '2026-09-1' + i,
  batteryLevelRaw: `${80 + i}`,
  wifiCurrentRaw: `${600 + i}`,
  wifiPrevRaw: `${500 + i}`,
  wifiComparisonRaw: i % 2 === 0 ? '+' : '-',
  gsmCurrentRaw: `${300 + i}`,
  gsmPrevRaw: `${200 + i}`,
  gsmComparisonRaw: '>',
  gsm80PctRaw: '37.85',
}));

const s24Rows = devices.map((d, i) => ({
  aliasRaw: d.aliasRaw,
  softwareOs: i === 0 ? 'N' : 'O',
  softwareApp: 'O',
  hardwareCamera: 'O',
  hardwareLcd: 'O',
  hardwareNetwork: i === 2 ? 'N' : 'O',
  hardwareCharge: 'O',
  systemModulation: 'O',
}));

const s25Rows = [
  { date: '2026-09-05', alias: 'MEDAN-01', location: 'Site A', anomaly: 'Battery drop\nbelow threshold', solution: 'Replace battery', status: 'Done' },
  { date: null, alias: null, location: null, anomaly: null, solution: null, status: null },
  { date: '2026-09-18', alias: 'MEDAN-03', location: 'Site C', anomaly: 'LCD flicker', solution: 'Reseat cable', status: 'Open' },
];

function measure(tpl: DocxTemplateService, doc: Document): Record<string, unknown> {
  const t7 = tpl.findTableBySignature(doc, 5, 14);
  const t5 = tpl.findTableBySignature(doc, 16, 16);
  const t2 = tpl.findTableBySignature(doc, 7, 14);
  const tr = Array.from(t7.childNodes).find((n) => n.nodeName === 'w:tr') as Element;
  const cells = tpl.getLogicalCells(tr);
  const firstData = Array.from(t5.childNodes).filter((n) => n.nodeName === 'w:tr')[3] as Element;
  const sdtCell = tpl.getLogicalCells(firstData)[2];
  return {
    gridWidthsT7: tpl.gridWidths(t7),
    gridWidthsT5First4: tpl.gridWidths(t5).slice(0, 4),
    sectionTextWidthT7: tpl.getSectionTextWidthTwips(t7),
    spanT2Header0: tpl.spanOf(tpl.getLogicalCells(Array.from(t2.childNodes).find((n) => n.nodeName === 'w:tr') as Element)[0]),
    marginT7: tpl.marginTwips(t7, cells[0]),
    indentT7: tpl.indentTwips(cells[0]),
    headerLabelT2: tpl.headerCellLabel(tpl.getLogicalCells(Array.from(t2.childNodes).find((n) => n.nodeName === 'w:tr') as Element)[6]),
    textWidth: tpl.textWidthPt('GSM 80% dari Maximum Quota (GB)', 10),
    textWidthSmall: tpl.textWidthPt('Wifi Usage', 8),
    cellText: tpl.getCellText(tpl.getLogicalCells(tr)[1]),
    sdtCheckedText: tpl.getCellText(sdtCell),
  };
}

function main() {
  const outPath = process.argv[2];
  if (!outPath) throw new Error('output path required');
  const tpl = new DocxTemplateService();
  const result: Record<string, unknown> = {};

  result.inventory = tpl.inventory();
  result.templateHash = sha(fs.readFileSync(DocxTemplateService.TEMPLATE_PATH));

  const { zip, hash, buf } = tpl.loadZip();
  result.sourceHash = hash;
  result.sourceBytes = buf.length;

  const doc = tpl.parseDocXml(tpl.getDocXml(zip));

  tpl.updateCoverParagraphs(doc, 'Monthly Report Region 1', 'Medan');
  tpl.updateSectionAreaHeadings(doc, 'MEDAN');
  tpl.updatePeriodeParagraph(doc, '21 Agustus 2026 s.d. 20 September 2026');

  new Section21Service(tpl).inject(doc, devices as any, s21Rows as any);
  new Section22Service(tpl).inject(doc, devices as any, s22Rows as any, '3:21:41');
  new Section23Service(tpl).inject(doc, devices as any, s23Rows as any);
  new Section24Service(tpl).inject(doc, devices as any, s24Rows as any);
  new Section25Service(tpl).inject(doc, s25Rows as any);
  new Section26Service(tpl).inject(doc, null, null, zip);
  new Section27Service(tpl).inject(doc, devices as any, [], zip);

  result.measure = measure(tpl, doc);

  tpl.normalizeAllTableHeaders(doc);
  tpl.applyTableTypography(doc);
  tpl.cleanPlaceholdersAndTrailingSpacers(doc);

  const outXml = tpl.serializeDocXml(doc);
  zip.file('word/document.xml', outXml);
  const outBuf: Buffer = (zip as any).generate({ type: 'nodebuffer' });

  result.docXml = { bytes: Buffer.byteLength(outXml), sha256: sha(outXml) };
  result.outDocx = { bytes: outBuf.length, sha256: sha(outBuf) };
  const zip2 = new PizZip(outBuf);
  result.zipEntries = Object.keys((zip2 as any).files).sort();
  result.zipEntryCount = result.zipEntries.length;
  result.roundTripDocXmlSha = sha(tpl.getDocXml(zip2));
  result.zipEntryListSha = sha((result.zipEntries as string[]).join('\n'));
  // ZIP container bytes embed entry timestamps, so only the payload can be
  // compared across runs. Everything except document.xml must stay identical.
  result.partHashesExceptDocXml = sha(
    (result.zipEntries as string[])
      .filter((n) => n !== 'word/document.xml')
      .map((n) => `${n}:${sha(zip2.file(n)!.asNodeBuffer())}`)
      .join('\n'),
  );

  const reparsed = tpl.parseDocXml(tpl.getDocXml(zip2));
  result.postStructure = {
    tables: Array.from(reparsed.getElementsByTagName('w:tbl')).length,
    sections: Array.from(reparsed.getElementsByTagName('w:sectPr')).length,
    pageBreaks: (tpl.getDocXml(zip2).match(/w:type="page"/g) || []).length,
    o: (tpl.getDocXml(zip2).match(/>O<\/w:t>/g) || []).length,
    n: (tpl.getDocXml(zip2).match(/>N<\/w:t>/g) || []).length,
    rid39: tpl.getDocXml(zip2).includes('rId39'),
    placeholders: (tpl.getDocXml(zip2).match(/\{[A-Z][A-Z 0-9._-]*\}/g) || []).length,
  };

  // Dead-but-public header normalizer: isolated document so it cannot pollute the main hash.
  const isoDoc = tpl.parseDocXml(tpl.getDocXml(tpl.loadZip().zip));
  const isoTable = tpl.findTableBySignature(isoDoc, 10, 14);
  tpl.normalizeHeaderCellParagraphs(tpl.getLogicalCells(Array.from(isoTable.childNodes).find((n) => n.nodeName === 'w:tr') as Element)[1]);
  result.isolatedNormalizeHeaderCellParagraphsSha = sha(tpl.serializeDocXml(isoDoc));

  fs.writeFileSync(outPath, JSON.stringify(result, null, 2));
  // terse summary for the console
  console.log(JSON.stringify({
    docXmlSha: result.docXml,
    outDocx: result.outDocx,
    zipEntryCount: result.zipEntryCount,
    zipEntryListSha: result.zipEntryListSha,
    postStructure: result.postStructure,
  }, null, 2));
}

main();

const fs = require('fs');
const PizZip = require('pizzip');
const { DOMParser } = require('@xmldom/xmldom');

const docxPath = 'C:/R-MARS/generated/R-MARS_REGION-I_MEDAN_1-Apr-2027_30-Apr-2027_v3.docx';
const buf = fs.readFileSync(docxPath);
const zip = new PizZip(buf);
const xml = zip.file('word/document.xml').asText();
const doc = new DOMParser().parseFromString(xml, 'text/xml');
const tbls = doc.getElementsByTagName('w:tbl');

console.log('Auditing regenerated DOCX:', docxPath);
console.log('Total tables:', tbls.length);

const sections = [
  { name: '2.1 (T2)', tblIdx: 2, headerRows: 1, footerRows: 0, expectedCols: 7 },
  { name: '2.2 (T3)', tblIdx: 3, headerRows: 1, footerRows: 1, expectedCols: 4 },
  { name: '2.3 (T4)', tblIdx: 4, headerRows: 1, footerRows: 0, expectedCols: 10 },
  { name: '2.4 (T5)', tblIdx: 5, headerRows: 3, footerRows: 0, expectedCols: 16 },
  { name: '2.7 (T7)', tblIdx: 7, headerRows: 1, footerRows: 0, expectedCols: 5 },
];

sections.forEach(sec => {
  const tbl = tbls[sec.tblIdx];
  const trs = Array.from(tbl.childNodes).filter(n => n.nodeName === 'w:tr');
  const dataEnd = sec.footerRows > 0 ? trs.length - sec.footerRows : trs.length;
  const dataRows = trs.slice(sec.headerRows, dataEnd);
  console.log(`\n=== Section ${sec.name} ===`);
  console.log(`Total rows: ${trs.length}, Data rows: ${dataRows.length} (expected 30)`);

  const numbers = [];
  let hasNumPrCount = 0;
  dataRows.forEach((tr, idx) => {
    const cells = Array.from(tr.childNodes).filter(n => n.nodeName === 'w:tc' || n.nodeName === 'w:sdt');
    const c0 = cells[0];
    const text = Array.from(c0.getElementsByTagName('w:t')).map(t => t.textContent).join('');
    const hasNumPr = !!c0.getElementsByTagName('w:numPr')[0];
    if (hasNumPr) hasNumPrCount++;
    numbers.push(text);
  });

  console.log(`Numbers sample (first 5): ${numbers.slice(0, 5).join(', ')}`);
  console.log(`Numbers sample (last 5): ${numbers.slice(-5).join(', ')}`);
  console.log(`w:numPr count in data rows: ${hasNumPrCount} (must be 0 to avoid double numbering)`);

  // Check 1 to 30 sequential
  const expectedNums = Array.from({ length: 30 }, (_, i) => String(i + 1));
  const isSequential = numbers.length === 30 && numbers.every((n, i) => n === expectedNums[i]);
  console.log(`Numbers 1..30 sequential & exact: ${isSequential}`);

  // Check total row for 2.2
  if (sec.footerRows > 0) {
    const totalRow = trs[trs.length - 1];
    const cells = Array.from(totalRow.childNodes).filter(n => n.nodeName === 'w:tc' || n.nodeName === 'w:sdt');
    const label = Array.from(cells[1].getElementsByTagName('w:t')).map(t => t.textContent).join('');
    const totalVal = Array.from(cells[cells.length - 1].getElementsByTagName('w:t')).map(t => t.textContent).join('');
    console.log(`Total row label: "${label}", Total value: "${totalVal}" (expected "01:30:00")`);
  }
});

// Check T7 floating layout
const t7 = tbls[7];
const t7tblPr = t7.getElementsByTagName('w:tblPr')[0];
const hasTblpPr = !!t7tblPr.getElementsByTagName('w:tblpPr')[0];
console.log(`\nT7 has floating <w:tblpPr>: ${hasTblpPr} (must be false to prevent Section 3 overlap)`);

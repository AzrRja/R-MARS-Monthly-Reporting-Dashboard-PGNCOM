// @ts-nocheck
const PizZip = require('pizzip');
const fs = require('fs');
const { DOMParser } = require('@xmldom/xmldom');

const GENERATED_PATH = 'C:/R-MARS/generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx';

const buffer = fs.readFileSync(GENERATED_PATH);
const zip = new PizZip(buffer);
const docXml = zip.file('word/document.xml').asText();
const doc = new DOMParser().parseFromString(docXml, 'text/xml');

console.log('=== Section 2.5 (T6) - Corrective Maintenance Table ===');
const tables = doc.getElementsByTagName('w:tbl');
console.log('Total tables in document: ' + tables.length);

for (let i = 0; i < tables.length; i++) {
  const table = tables[i];
  const grid = table.getElementsByTagName('w:tblGrid')[0];
  if (grid) {
    const cols = grid.getElementsByTagName('w:gridCol');
    if (cols.length === 4) {
      console.log('Table ' + i + ': 4 columns (likely T6 corrective maintenance)');
      const rows = table.getElementsByTagName('w:tr');
      console.log('  Rows: ' + rows.length);
      let rowCount = 0;
      for (let r = 0; r < Math.min(rows.length, 6); r++) {
        const row = rows[r];
        const cells = row.getElementsByTagName('w:tc');
        if (cells.length > 0) {
          let cellText = '';
          for (let c = 0; c < Math.min(cells.length, 4); c++) {
            const cell = cells[c];
            const texts = cell.getElementsByTagName('w:t');
            for (let t = 0; t < texts.length; t++) {
              cellText += texts[t].textContent || '';
            }
          }
          if (rowCount < 5) {
            console.log('  Row ' + rowCount + ': ' + cellText.substring(0, 100));
          }
          rowCount++;
        }
      }
    }
  }
}

console.log('\n=== Section 2.6 (T7) - Schedule Realization Table ===');
for (let i = 0; i < tables.length; i++) {
  const table = tables[i];
  const grid = table.getElementsByTagName('w:tblGrid')[0];
  if (grid) {
    const cols = grid.getElementsByTagName('w:gridCol');
    if (cols.length === 5) {
      console.log('Table ' + i + ': 5 columns (likely T7 schedule)');
      const rows = table.getElementsByTagName('w:tr');
      console.log('  Rows: ' + rows.length);
      let rowCount = 0;
      for (let r = 0; r < Math.min(rows.length, 6); r++) {
        const row = rows[r];
        const cells = row.getElementsByTagName('w:tc');
        if (cells.length >= 5) {
          let cellTexts = [];
          for (let c = 0; c < Math.min(cells.length, 5); c++) {
            const cell = cells[c];
            const texts = cell.getElementsByTagName('w:t');
            let cellText = '';
            for (let t = 0; t < texts.length; t++) {
              cellText += texts[t].textContent || '';
            }
            cellTexts.push(cellText.substring(0, 50));
          }
          if (rowCount < 5) {
            console.log('  Row ' + rowCount + ': [' + cellTexts.join('] [') + ']');
          }
          rowCount++;
        }
      }
    }
  }
}

console.log('\n=== Section 2.7 (T8) - Evidence Table ===');
for (let i = 0; i < tables.length; i++) {
  const table = tables[i];
  const grid = table.getElementsByTagName('w:tblGrid')[0];
  if (grid) {
    const cols = grid.getElementsByTagName('w:gridCol');
    if (cols.length === 3) {
      console.log('Table ' + i + ': 3 columns (likely T8 evidence)');
      const rows = table.getElementsByTagName('w:tr');
      console.log('  Rows: ' + rows.length);
      let rowCount = 0;
      for (let r = 0; r < Math.min(rows.length, 6); r++) {
        const row = rows[r];
        const cells = row.getElementsByTagName('w:tc');
        if (cells.length >= 3) {
          let cellTexts = [];
          for (let c = 0; c < Math.min(cells.length, 3); c++) {
            const cell = cells[c];
            const texts = cell.getElementsByTagName('w:t');
            let cellText = '';
            for (let t = 0; t < texts.length; t++) {
              cellText += texts[t].textContent || '';
            }
            cellTexts.push(cellText.substring(0, 50));
          }
          if (rowCount < 5) {
            console.log('  Row ' + rowCount + ': [' + cellTexts.join('] [') + ']');
          }
          rowCount++;
        }
      }
    }
  }
}

console.log('\n=== Check for SharePoint URL in document ===');
if (docXml.includes('sharepoint.example.com')) {
  console.log('FOUND: SharePoint URL present');
} else {
  console.log('ABSENT: SharePoint URL not found');
}

console.log('\n=== Check for "0000175" in document ===');
if (docXml.includes('0000175')) {
  console.log('FOUND: "0000175" present');
  const lines = docXml.split('\n');
  lines.forEach((l, i) => { if (l.includes('0000175')) console.log('Line ' + i + ': ' + l.substring(0, 200)); });
} else {
  console.log('ABSENT: "0000175" not found');
}

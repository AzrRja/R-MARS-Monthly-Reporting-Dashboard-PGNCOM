// @ts-nocheck
const PizZip = require('pizzip');
const fs = require('fs');
const { DOMParser } = require('@xmldom/xmldom');

const GENERATED_PATH = 'C:/R-MARS/generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx';

const buffer = fs.readFileSync(GENERATED_PATH);
const zip = new PizZip(buffer);
const docXml = zip.file('word/document.xml').asText();
const doc = new DOMParser().parseFromString(docXml, 'text/xml');

console.log('=== All Tables Analysis ===');
const tables = doc.getElementsByTagName('w:tbl');
for (let i = 0; i < tables.length; i++) {
  const table = tables[i];
  const grid = table.getElementsByTagName('w:tblGrid')[0];
  if (grid) {
    const cols = grid.getElementsByTagName('w:gridCol');
    console.log('Table ' + i + ': ' + cols.length + ' columns');
    const rows = table.getElementsByTagName('w:tr');
    console.log('  Total rows: ' + rows.length);
    
    const firstRow = rows[0];
    const firstCells = firstRow.getElementsByTagName('w:tc');
    let firstRowText = '';
    for (let c = 0; c < Math.min(firstCells.length, 5); c++) {
      const cell = firstCells[c];
      const texts = cell.getElementsByTagName('w:t');
      for (let t = 0; t < texts.length; t++) {
        firstRowText += (texts[t].textContent || '') + ' ';
      }
    }
    console.log('  First row: ' + firstRowText.substring(0, 100));
  }
}

console.log('\n=== Check for "2025-02-20" with context ===');
const lines = docXml.split('\n');
lines.forEach((l, i) => { 
  if (l.includes('2025-02-20')) { 
    const start = Math.max(0, l.indexOf('2025-02-20') - 80);
    const end = Math.min(l.length, l.indexOf('2025-02-20') + 80);
    console.log('Line ' + i + ': ' + l.substring(start, end)); 
  } 
});

console.log('\n=== Search for "Jawal" with context ===');
lines.forEach((l, i) => { 
  if (l.includes('Jawal')) { 
    const start = Math.max(0, l.indexOf('Jawal') - 50);
    const end = Math.min(l.length, l.indexOf('Jawal') + 100);
    console.log('Line ' + i + ': ' + l.substring(start, end)); 
  } 
});

console.log('\n=== Search for "Compiring" with context ===');
lines.forEach((l, i) => { 
  if (l.includes('Compiring')) { 
    const start = Math.max(0, l.indexOf('Compiring') - 50);
    const end = Math.min(l.length, l.indexOf('Compiring') + 100);
    console.log('Line ' + i + ': ' + l.substring(start, end)); 
  } 
});

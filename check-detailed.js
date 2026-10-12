// @ts-nocheck
const PizZip = require('pizzip');
const fs = require('fs');

const GENERATED_PATH = 'C:/R-MARS/generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx';

const buffer = fs.readFileSync(GENERATED_PATH);
const zip = new PizZip(buffer);
const docXml = zip.file('word/document.xml').asText();

console.log('=== Search for all occurrences ===\n');

// Count occurrences
const checkStrings = ['2025-02-20', 'sharepoint.example.com', 'example.com/sample_url', '0000175', 'Jawal Rencana', 'Compiring Usage Wifi'];
checkStrings.forEach(s => {
  const matches = docXml.match(new RegExp(s.replace(/\./g, '\\.'), 'g'));
  console.log(s + ': ' + (matches ? matches.length : 0) + ' occurrence(s)');
});

console.log('\n=== Extract tables with 5 columns (T7) ===');
const tables5 = [];
let tableStart = 0;
let tableCount = 0;
while (true) {
  const tableIdx = docXml.indexOf('<w:tbl', tableStart);
  if (tableIdx === -1) break;
  const gridIdx = docXml.indexOf('<w:tblGrid', tableIdx);
  if (gridIdx === -1) break;
  const closeGrid = docXml.indexOf('</w:tblGrid', gridIdx);
  if (closeGrid === -1) break;
  
  const gridContent = docXml.substring(gridIdx, closeGrid);
  const colMatches = gridContent.match(/<w:gridCol[^>]*\/>/g);
  if (colMatches && colMatches.length === 5) {
    tables5.push({ tableIdx, colCount: 5, tableNumber: tableCount + 1 });
  }
  
  const closeTable = docXml.indexOf('</w:tbl', tableIdx);
  tableStart = closeTable === -1 ? docXml.length : closeTable;
  tableCount++;
}

console.log('Found ' + tables5.length + ' tables with 5 columns\n');

tables5.forEach(t => {
  console.log('Table ' + t.tableNumber + ' at position ' + t.tableIdx);
  
  const tableContent = docXml.substring(t.tableIdx, docXml.indexOf('</w:tbl', t.tableIdx) + 9);
  
  const jawalIdx = tableContent.indexOf('Jawal');
  if (jawalIdx !== -1) {
    console.log('  Contains "Jawal" at offset ' + jawalIdx);
    console.log('  Context: ' + tableContent.substring(Math.max(0, jawalIdx-30), Math.min(tableContent.length, jawalIdx+100)));
  } else {
    console.log('  NO "Jawal" found');
  }
  
  const compartIdx = tableContent.indexOf('Compiring');
  if (compartIdx !== -1) {
    console.log('  Contains "Compiring" at offset ' + compartIdx);
    console.log('  Context: ' + tableContent.substring(Math.max(0, compartIdx-30), Math.min(tableContent.length, compartIdx+100)));
  } else {
    console.log('  NO "Compiring" found');
  }
});

console.log('\n=== Search for evidence cells (T7) ===');
tables5.forEach(t => {
  const tableContent = docXml.substring(t.tableIdx, docXml.indexOf('</w:tbl', t.tableIdx) + 9);
  const evidenceCells = tableContent.match(/<w:tc[^>]*>\s*<w:p[^>]*>[\s\S]*?<\/w:p>\s*<\/w:tc>/g);
  if (evidenceCells) {
    console.log('Table ' + t.tableNumber + ' evidence cells: ' + evidenceCells.length);
    evidenceCells.slice(0, 3).forEach((cell, i) => {
      const text = cell.replace(/<[^>]+>/g, '').trim();
      if (text) {
        console.log('  Cell ' + (i+1) + ': "' + text.substring(0, 50) + '"');
      } else {
        console.log('  Cell ' + (i+1) + ': EMPTY');
      }
    });
  }
});

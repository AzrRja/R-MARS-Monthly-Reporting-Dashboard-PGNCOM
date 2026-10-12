// @ts-nocheck
const PizZip = require('pizzip');
const fs = require('fs');

const GENERATED_PATH = 'C:/R-MARS/generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx';

const buffer = fs.readFileSync(GENERATED_PATH);
const zip = new PizZip(buffer);
const docXml = zip.file('word/document.xml').asText();

console.log('=== Check all tables with column counts ===\n');

const tables = [];
let tableStart = 0;
while (true) {
  const tableIdx = docXml.indexOf('<w:tbl', tableStart);
  if (tableIdx === -1) break;
  
  const gridIdx = docXml.indexOf('<w:tblGrid', tableIdx);
  if (gridIdx === -1) break;
  const closeGrid = docXml.indexOf('</w:tblGrid', gridIdx);
  if (closeGrid === -1) break;
  
  const gridContent = docXml.substring(gridIdx, closeGrid);
  const colMatches = gridContent.match(/<w:gridCol[^>]*\/>/g);
  
  const closeTable = docXml.indexOf('</w:tbl', tableIdx);
  const tableContent = docXml.substring(tableIdx, closeTable === -1 ? docXml.length : closeTable + 9);
  
  tables.push({
    number: tables.length + 1,
    idx: tableIdx,
    cols: colMatches ? colMatches.length : 0,
    content: tableContent
  });
  
  tableStart = closeTable === -1 ? docXml.length : closeTable;
}

tables.forEach(t => {
  console.log('Table ' + t.number + ': ' + t.cols + ' columns');
});

console.log('\n=== Find T7 (schedule realization with Jawal/Compiring) ===\n');

tables.forEach(t => {
  if (t.cols === 5) {
    const hasJawal = t.content.includes('Jawal Rencana') || t.content.includes('Jawal');
    const hasCompiring = t.content.includes('Compiring');
    
    console.log('Table ' + t.number + ' (5 cols):');
    console.log('  Has "Jawal": ' + hasJawal);
    console.log('  Has "Compiring": ' + hasCompiring);
    
    if (hasJawal || hasCompiring) {
      const jawalIdx = t.content.indexOf('Jawal');
      if (jawalIdx !== -1) {
        console.log('  Jawal context: ' + t.content.substring(Math.max(0, jawalIdx-100), Math.min(t.content.length, jawalIdx+200)));
      }
      
      const compartIdx = t.content.indexOf('Compiring');
      if (compartIdx !== -1) {
        console.log('  Compiring context: ' + t.content.substring(Math.max(0, compartIdx-100), Math.min(t.content.length, compartIdx+200)));
      }
    }
  }
});

console.log('\n=== Check for SharePoint URL in T7 tables ===');
tables.forEach(t => {
  if (t.cols === 5 && (t.content.includes('sharepoint') || t.content.includes('example.com'))) {
    console.log('Table ' + t.number + ' contains SharePoint/URL:');
    if (t.content.includes('sharepoint.example.com')) {
      const idx = t.content.indexOf('sharepoint.example.com');
      console.log('  ' + t.content.substring(Math.max(0, idx-50), Math.min(t.content.length, idx+150)));
    }
  }
});

console.log('\n=== Check evidence cells in T7 tables ===');
tables.forEach(t => {
  if (t.cols === 5) {
    const evidencePattern = /Evidence\s+Battery|Evidence\s+WLAN|Evidence\s+GSM/g;
    const hasEvidence = t.content.match(evidencePattern);
    if (hasEvidence) {
      console.log('Table ' + t.number + ' has evidence labels: ' + hasEvidence.length);
    }
  }
});

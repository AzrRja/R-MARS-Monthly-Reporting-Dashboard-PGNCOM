// @ts-nocheck
const PizZip = require('pizzip');
const fs = require('fs');

const GENERATED_PATH = 'C:/R-MARS/generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx';

const buffer = fs.readFileSync(GENERATED_PATH);
const zip = new PizZip(buffer);
const docXml = zip.file('word/document.xml').asText();

console.log('=== Search for exact label strings ===\n');

const labels = [
  'Jawal Rencana Periode Berikutnya',
  'Compiring Usage Wifi',
  'Jawal',
  'Compiring'
];

labels.forEach(label => {
  const matches = [];
  let pos = 0;
  while (true) {
    const idx = docXml.indexOf(label, pos);
    if (idx === -1) break;
    matches.push(idx);
    pos = idx + 1;
  }
  console.log('"' + label + '": ' + matches.length + ' occurrence(s)');
  if (matches.length > 0 && matches.length <= 5) {
    matches.forEach(idx => {
      const start = Math.max(0, idx - 80);
      const end = Math.min(docXml.length, idx + 150);
      const context = docXml.substring(start, end);
      const clean = context.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      console.log('  At ' + idx + ': ' + clean.substring(0, 200));
    });
  }
});

console.log('\n=== Extract full T7 table content ===');

let tableStart = 0;
let tableCount = 0;
let t7Found = null;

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
  
  if (colMatches && colMatches.length === 5) {
    tableCount++;
    console.log('\n--- Table ' + tableCount + ' (5 columns) ---');
    console.log('Contains Jawal: ' + tableContent.includes('Jawal'));
    console.log('Contains Compiring: ' + tableContent.includes('Compiring'));
    console.log('Contains 2025-02-20: ' + tableContent.includes('2025-02-20'));
    console.log('Contains sharepoint: ' + tableContent.includes('sharepoint'));
    console.log('Contains 0000175: ' + tableContent.includes('0000175'));
    
    if (tableContent.includes('Evidence')) {
      console.log('Contains Evidence labels');
    }
    
    if (tableContent.includes('Jawal') || tableContent.includes('Compiring')) {
      t7Found = tableContent;
    }
  }
  
  tableStart = closeTable === -1 ? docXml.length : closeTable;
}

if (t7Found) {
  console.log('\n=== T7 table with Jawal/Compiring found ===');
  const jawalPos = t7Found.indexOf('Jawal');
  if (jawalPos !== -1) {
    const start = Math.max(0, jawalPos - 100);
    const end = Math.min(t7Found.length, jawalPos + 300);
    console.log('Context around Jawal:\n' + t7Found.substring(start, end).replace(/<[^>]+>/g, ' '));
  }
  
  const compartPos = t7Found.indexOf('Compiring');
  if (compartPos !== -1) {
    const start = Math.max(0, compartPos - 100);
    const end = Math.min(t7Found.length, compartPos + 300);
    console.log('\nContext around Compiring:\n' + t7Found.substring(start, end).replace(/<[^>]+>/g, ' '));
  }
}

console.log('\n=== Final check for forbidden strings in entire document ===');
const forbidden = [
  { str: '2025-02-20', found: docXml.includes('2025-02-20') },
  { str: 'sharepoint.example.com', found: docXml.includes('sharepoint.example.com') },
  { str: 'example.com/sample_url', found: docXml.includes('example.com/sample_url') },
  { str: '0000175', found: docXml.includes('0000175') }
];

forbidden.forEach(item => {
  console.log(item.str.padEnd(30) + ': ' + (item.found ? 'PRESENT (BAD)' : 'ABSENT (GOOD)'));
});

console.log('\n=== Final check for allowed strings ===');
const allowed = [
  { str: 'Jawal Rencana', found: docXml.includes('Jawal Rencana') },
  { str: 'Compiring Usage Wifi', found: docXml.includes('Compiring Usage Wifi') }
];

allowed.forEach(item => {
  console.log(item.str.padEnd(30) + ': ' + (item.found ? 'PRESENT (OK)' : 'ABSENT (MAY BE ISSUE)'));
});

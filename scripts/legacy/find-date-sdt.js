const fs = require('fs');
const { DOMParser } = require('@xmldom/xmldom');
const PizZip = require('pizzip');

const TEMPLATE_PATH = 'C:/R-MARS/new template/MONTHLY REPORT Template.docx';

const zip = new PizZip(fs.readFileSync(TEMPLATE_PATH));
const xml = zip.file('word/document.xml').asText();
const doc = new DOMParser().parseFromString(xml, 'text/xml');

console.log('=== ALL SDT WITH w:date ELEMENTS ===\n');

const sdts = doc.getElementsByTagName('w:sdt');
console.log('Total SDTs:', sdts.length);

let found2025 = false;
for (let i = 0; i < sdts.length; i++) {
  const sdt = sdts[i];
  const pr = sdt.getElementsByTagName('w:sdtPr')[0];
  if (!pr) continue;
  
  const date = pr.getElementsByTagName('w:date')[0];
  if (!date) continue;
  
  const fd = date.getElementsByTagName('w:fullDate')[0];
  if (!fd) continue;
  
  const val = fd.getAttribute('w:val');
  if (val && val.includes('2025-02-20')) {
    console.log(`\n*** FOUND w:sdt at index ${i} with w:fullDate="${val}" ***`);
    found2025 = true;
    
    const tc = sdt.parentNode;
    const tr = tc ? tc.parentNode : null;
    const tbl = tr ? tr.parentNode : null;
    
    if (tbl) {
      const grid = tbl.getElementsByTagName('w:tblGrid')[0];
      if (grid) {
        const cols = grid.getElementsByTagName('w:gridCol');
        console.log(`  Table columns: ${cols.length}`);
      }
      
      const tblId = tbl.getAttribute('w:tblId') || tbl.getAttribute('w15:tblId') || 'N/A';
      console.log(`  Table ID: ${tblId}`);
      
      const rows = tbl.getElementsByTagName('w:tr');
      console.log(`  Table rows: ${rows.length}`);
    }
    
    const sdtXml = new XMLSerializer().serializeToString(sdt);
    console.log(`  SDT XML preview (200 chars):`);
    console.log('  ' + sdtXml.substring(0, 200).replace(/\n/g, ' ').substring(0, 180));
  }
}

if (!found2025) {
  console.log('\nNo SDT with 2025-02-20 found.');
}

const allDates = [];
for (let i = 0; i < sdts.length; i++) {
  const sdt = sdts[i];
  const pr = sdt.getElementsByTagName('w:sdtPr')[0];
  if (!pr) continue;
  const date = pr.getElementsByTagName('w:date')[0];
  if (!date) continue;
  const fd = date.getElementsByTagName('w:fullDate')[0];
  if (fd) {
    allDates.push({ idx: i, val: fd.getAttribute('w:val') });
  }
}

console.log(`\n=== ALL ${allDates.length} SDT WITH w:fullDate ===`);
allDates.forEach(d => {
  console.log(`SDT ${d.idx}: w:fullDate="${d.val}"`);
});

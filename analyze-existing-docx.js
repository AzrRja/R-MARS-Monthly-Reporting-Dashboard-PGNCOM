const fs = require('fs');
const PizZip = require('pizzip');
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');

const docxPath = 'C:/R-MARS/generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx';
const buf = fs.readFileSync(docxPath);

console.log(`Loaded DOCX: ${buf.length} bytes`);

const zip = new PizZip(buf);
const docXml = zip.file('word/document.xml').asText();
console.log(`document.xml size: ${docXml.length} chars`);

const doc = new DOMParser().parseFromString(docXml, 'text/xml');
const dateElements = doc.getElementsByTagName('w:date');

console.log(`\n=== FOUND ${dateElements.length} w:date ELEMENTS ===\n`);

for (let i = 0; i < dateElements.length; i++) {
  const el = dateElements[i];
  const parent = el.parentElement;
  const sdtParent = parent?.parentElement;
  const tc = sdtParent?.parentElement;
  const tr = tc?.parentElement;
  const tbl = tr?.parentElement;
  
  console.log(`\n=== w:date #${i + 1} ===`);
  console.log('Full w:date element:');
  const elXml = new XMLSerializer().serializeToString(el);
  console.log('  ' + elXml.substring(0, 200));
  console.log('\nw:date attributes:');
  for (let j = 0; j < el.attributes.length; j++) {
    const attr = el.attributes[j];
    console.log(`  ${attr.name}="${attr.value}"`);
  }
  
  if (parent) {
    console.log('\nParent w:sdt context (first 500 chars):');
    const sdtXml = new XMLSerializer().serializeToString(parent);
    console.log('  ' + sdtXml.substring(0, 500) + (sdtXml.length > 500 ? '...' : ''));
    if (parent.attributes.length > 0) {
      console.log('\n  w:sdt attributes:');
      for (let j = 0; j < parent.attributes.length; j++) {
        const attr = parent.attributes[j];
        console.log(`    ${attr.name}="${attr.value}"`);
      }
    }
  }
  
  if (tbl) {
    const tblGrid = tbl.getElementsByTagName('w:tblGrid')[0];
    if (tblGrid) {
      const cols = tblGrid.getElementsByTagName('w:gridCol');
      console.log(`\n  Belongs to table with ${cols.length} grid columns`);
    }
  }
}

console.log(`\n\n=== SUMMARY ===`);
console.log(`Total w:date elements found: ${dateElements.length}`);

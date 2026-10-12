// @ts-nocheck
const PizZip = require('pizzip');
const fs = require('fs');

const GENERATED_PATH = 'C:/R-MARS/generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx';

const buffer = fs.readFileSync(GENERATED_PATH);
const zip = new PizZip(buffer);
const docXml = zip.file('word/document.xml').asText();

console.log('=== All occurrences of "2025-02-20" ===\n');

let pos = 0;
let count = 0;
while (true) {
  const idx = docXml.indexOf('2025-02-20', pos);
  if (idx === -1) break;
  count++;
  
  const start = Math.max(0, idx - 150);
  const end = Math.min(docXml.length, idx + 150);
  const context = docXml.substring(start, end);
  
  console.log('Occurrence ' + count + ' at position ' + idx + ':');
  console.log(context.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').substring(0, 200));
  console.log('---');
  pos = idx + 1;
}

console.log('\nTotal: ' + count + ' occurrence(s) of "2025-02-20"');

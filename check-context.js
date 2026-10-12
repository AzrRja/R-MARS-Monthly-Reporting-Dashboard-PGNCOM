// @ts-nocheck
const PizZip = require('pizzip');
const fs = require('fs');

const GENERATED_PATH = 'C:/R-MARS/generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx';

const buffer = fs.readFileSync(GENERATED_PATH);
const zip = new PizZip(buffer);
const docXml = zip.file('word/document.xml').asText();

console.log('=== Detailed context for 2025-02-20 occurrences ===\n');

const occurrences = [];
let pos = 0;
let count = 0;
while (true) {
  const idx = docXml.indexOf('2025-02-20', pos);
  if (idx === -1) break;
  count++;
  
  const start = Math.max(0, idx - 200);
  const end = Math.min(docXml.length, idx + 200);
  const context = docXml.substring(start, end);
  occurrences.push({ idx, context });
  pos = idx + 1;
}

occurrences.forEach((occ, i) => {
  console.log('Occurrence ' + (i+1) + ' at ' + occ.idx + ':');
  console.log(occ.context);
  console.log('---\n');
});

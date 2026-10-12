const fs = require('fs');
const PizZip = require('pizzip');

const TEMPLATE_PATH = 'C:/R-MARS/new template/MONTHLY REPORT Template.docx';

const zip = new PizZip(fs.readFileSync(TEMPLATE_PATH));
const xml = zip.file('word/document.xml').asText();

const idx = xml.indexOf('2025-02-20');
if (idx < 0) {
  console.log('2025-02-20 NOT FOUND');
  process.exit(0);
}

const start = Math.max(0, idx - 200);
const end = Math.min(xml.length, idx + 200);
const context = xml.substring(start, end);

console.log('2025-02-20 found at position:', idx);
console.log('\n=== CONTEXT (200 chars before/after) ===\n');
console.log(context);

const matches = context.match(/<[^>]*w:[^>]*fullDate[^>]*>/g);
if (matches) {
  console.log('\n=== MATCHING ELEMENTS ===');
  matches.forEach((m, i) => console.log(`${i}: ${m.substring(0, 100)}...`));
}

const matches2 = context.match(/<[^>]*w:[^>]*date[^>]*>/g);
if (matches2) {
  console.log('\n=== DATE ELEMENTS ===');
  matches2.forEach((m, i) => console.log(`${i}: ${m.substring(0, 100)}...`));
}

const fs = require('fs');
const PizZip = require('pizzip');
const { DOMParser } = require('@xmldom/xmldom');

const TEMPLATE_PATH = 'C:/R-MARS/new template/MONTHLY REPORT Template.docx';

function loadZip() {
  const buf = fs.readFileSync(TEMPLATE_PATH);
  const zip = new PizZip(buf);
  return { zip, buf };
}

function getDocXml(zip) {
  const f = zip.file('word/document.xml');
  if (!f) throw new Error('document.xml not found');
  return f.asText();
}

const { zip } = loadZip();
const docXml = getDocXml(zip);

console.log('=== FULL XML SEARCH FOR FORBIDDEN STRINGS ===\n');

const checks = [
  { str: '2025-02-20', desc: 'Default date value' },
  { str: 'sharepoint.example.com', desc: 'Sharepoint sample URL' },
  { str: 'example.com/sample_url', desc: 'Sample URL' },
  { str: '0000175', desc: 'Gap subscription number' },
];

let foundAny = false;

checks.forEach(c => {
  const idx = docXml.indexOf(c.str);
  if (idx >= 0) {
    foundAny = true;
    const start = Math.max(0, idx - 150);
    const end = Math.min(docXml.length, idx + 150);
    console.log(`FOUND ❌ ${c.desc} (position ${idx}):`);
    console.log(docXml.substring(start, end));
    console.log('');
  } else {
    console.log(`ABSENT ✓ ${c.desc}`);
  }
});

if (foundAny) {
  console.log('\n=== PROBLEM: Forbidden strings found in template! ===');
  console.log('This template has hardcoded values that should be cleared for empty reports.');
} else {
  console.log('\n=== SUCCESS: No forbidden strings found in template XML ===');
  console.log('The template is clean for empty report generation.');
}

const totalLines = docXml.split('\n').length;
console.log(`\nTotal XML lines: ${totalLines}`);
console.log(`Total XML length: ${docXml.length} characters`);

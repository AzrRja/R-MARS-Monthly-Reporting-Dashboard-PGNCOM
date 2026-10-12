const fs = require('fs');
const PizZip = require('pizzip');

const buf = fs.readFileSync('C:/R-MARS/bahan/01-template-report/MONTHLY REPORT REGION I AREA LAMPUNG September.docx');
const zip = new PizZip(buf);
const docXml = zip.file('word/document.xml').asText();

const dateMatches = [...docXml.matchAll(/<w:date[^>]*>.*?<\/w:date>/g)];
console.log('=== Summary ===');
console.log('Total w:date elements:', dateMatches.length);

const with2025 = docXml.match(/2025-02-20/g) || [];
console.log('2025-02-20 text count:', with2025.length);

const fullDate2025 = docXml.match(/w:fullDate="2025-02-20"/g) || [];
console.log('w:fullDate="2025-02-20" count:', fullDate2025.length);

const with2025T = docXml.match(/2025-02-20T/g) || [];
console.log('2025-02-20T count:', with2025T.length);
console.log('');

console.log('First 20 w:date elements (checking for Section 2.5):');
for (let i = 0; i < Math.min(20, dateMatches.length); i++) {
  const el = dateMatches[i][0];
  const fullDateMatch = el.match(/w:fullDate="([^"]*)"/);
  const fullDate = fullDateMatch ? fullDateMatch[1] : 'none';
  console.log("Date " + (i+1) + ": " + fullDate);
}
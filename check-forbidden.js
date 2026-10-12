// @ts-nocheck
const PizZip = require('pizzip');
const fs = require('fs');

const GENERATED_PATH = 'C:/R-MARS/generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx';

const buffer = fs.readFileSync(GENERATED_PATH);
const zip = new PizZip(buffer);
const docXml = zip.file('word/document.xml').asText();

const checks = {
  '2025-02-20': docXml.includes('2025-02-20'),
  'sharepoint.example.com': docXml.includes('sharepoint.example.com'),
  'example.com/sample_url': docXml.includes('example.com/sample_url'),
  '0000175': docXml.includes('0000175'),
  'Jawal Rencana': docXml.includes('Jawal Rencana'),
  'Compiring Usage Wifi': docXml.includes('Compiring Usage Wifi'),
};

console.log('=== Forbidden String Checks (must be false) ===');
for (const [key, val] of Object.entries(checks)) {
  console.log(key.padEnd(30) + ': ' + val);
}

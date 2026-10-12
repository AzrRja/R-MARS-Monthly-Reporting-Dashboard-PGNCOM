// @ts-nocheck
const fs = require('fs');
const path = require('path');
const PizZip = require('pizzip');
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');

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

function parseDocXml(docXml) {
  return new DOMParser().parseFromString(docXml, 'text/xml');
}

function findTablesByGridCols(doc, gridCols) {
  const tbls = Array.from(doc.getElementsByTagName('w:tbl'));
  return tbls.filter(tbl => {
    const grid = tbl.getElementsByTagName('w:tblGrid')[0];
    if (!grid) return false;
    const cols = grid.getElementsByTagName('w:gridCol');
    return cols.length === gridCols;
  });
}

function findTableBySignature(doc, gridCols, expectedRows) {
  const cands = findTablesByGridCols(doc, gridCols);
  for (const tbl of cands) {
    const rows = Array.from(tbl.childNodes).filter(n => n.nodeName === 'w:tr');
    const count = rows.length || tbl.getElementsByTagName('w:tr').length;
    if (count === expectedRows) return tbl;
  }
  return cands[0] || null;
}

function getLogicalCells(tr) {
  return Array.from(tr.childNodes).filter(n => {
    const name = n.nodeName;
    return name === 'w:tc' || name === 'w:sdt';
  });
}

function inspectSection(doc, secId, gridCols, expectedRows, label) {
  const t = findTableBySignature(doc, gridCols, expectedRows);
  console.log(`\n=== ${label} (${secId}) ===`);
  if (!t) {
    console.log(`Table NOT FOUND (gridCols=${gridCols}, rows=${expectedRows})`);
    return;
  }
  
  const trs = Array.from(t.childNodes).filter(n => n.nodeName === 'w:tr');
  console.log(`Found table with ${trs.length} rows`);
  
  trs.forEach((tr, i) => {
    const cells = getLogicalCells(tr);
    const rowText = cells.map(c => {
      const tc = c.nodeName === 'w:tc' ? c : c.getElementsByTagName('w:tc')[0];
      if (!tc) return '[NO TC]';
      const paras = tc.getElementsByTagName('w:p');
      return Array.from(paras).map(p => {
        const runs = p.getElementsByTagName('w:t');
        return Array.from(runs).map(rt => rt.textContent || '').join('');
      }).join('|');
    }).join(' || ');
    console.log(`Row ${i}: ${rowText.substring(0, 150)}${rowText.length > 150 ? '...' : ''}`);
  });
}

function checkForbiddenStrings(docXml) {
  console.log('\n=== FORBIDDEN STRING CHECKS ===');
  const checks = [
    { str: '2025-02-20', desc: 'Default date value' },
    { str: 'http://sharepoint.example.com/schedule.xlsx', desc: 'Sharepoint sample URL' },
    { str: 'http://example.com/sample_url', desc: 'Sample URL' },
    { str: '0000175', desc: 'Gap subscription number' },
  ];
  
  checks.forEach(c => {
    const found = docXml.includes(c.str);
    console.log(`${found ? 'FOUND ❌' : 'ABSENT ✓'}: ${c.desc} (${c.str.substring(0, 25)}...)`);
  });
}

async function main() {
  console.log('=== INSPECTING DOCX TEMPLATE FOR EMPTY REPORT ===');
  
  const { zip } = loadZip();
  const docXml = getDocXml(zip);
  const doc = parseDocXml(docXml);
  
  checkForbiddenStrings(docXml);
  
  inspectSection(doc, '2.5', 11, 12, 'Section 2.5 (T5) - Corrective Maintenance');
  inspectSection(doc, '2.6', 10, 12, 'Section 2.6 (T6) - Schedule Realization');
  inspectSection(doc, '2.7', 5, 14, 'Section 2.7 (T7) - Evidence');
  
  console.log('\n=== XML SAMPLE (around line numbers) ===');
  const lines = docXml.split('\n');
  console.log('Total lines:', lines.length);
  console.log('First 500 chars:', docXml.substring(0, 500));
  
  const s25 = findTableBySignature(doc, 11, 12);
  if (s25) {
    console.log('\n=== T5 (2.5) SDT CHECK ===');
    const sdts = s25.getElementsByTagName('w:sdt');
    console.log('SDT count in T5:', sdts.length);
    for (let i = 0; i < Math.min(3, sdts.length); i++) {
      const sdt = sdts[i];
      const pr = sdt.getElementsByTagName('w:sdtPr')[0];
      if (pr) {
        const date = pr.getElementsByTagName('w:date')[0];
        if (date) {
          console.log(`SDT ${i}: w:date found, checking for default`);
          const fullDate = date.getElementsByTagName('w:fullDate')[0];
          if (fullDate) {
            console.log('  w:fullDate value:', fullDate.getAttribute('w:val'));
          }
        }
      }
    }
  }
}

main().catch(console.error);

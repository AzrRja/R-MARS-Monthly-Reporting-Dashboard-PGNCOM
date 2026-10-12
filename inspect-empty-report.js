// @ts-nocheck
const PizZip = require('pizzip');
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');
const fs = require('fs');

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

function checkForbiddenStrings(docXml) {
  console.log('=== FORBIDDEN STRING CHECKS (IN TEMPLATE) ===');
  
  const checks = [
    { str: '2025-02-20', desc: 'Default date value' },
    { str: 'sharepoint.example.com', desc: 'Sharepoint sample URL' },
    { str: 'example.com/sample_url', desc: 'Sample URL' },
    { str: '0000175', desc: 'Gap subscription number' },
  ];
  
  const results = {};
  checks.forEach(c => {
    const found = docXml.includes(c.str);
    results[c.str] = found;
    console.log(`${found ? 'FOUND ❌' : 'ABSENT ✓'}: ${c.desc}`);
  });
  
  return results;
}

function inspectSection(doc, gridCols, expectedRows, label) {
  const t = findTableBySignature(doc, gridCols, expectedRows);
  console.log(`\n=== ${label} ===`);
  
  if (!t) {
    console.log('Table NOT FOUND');
    return null;
  }
  
  const trs = Array.from(t.childNodes).filter(n => n.nodeName === 'w:tr');
  console.log(`Found table with ${trs.length} rows`);
  
  const rowsData = [];
  trs.forEach((tr, i) => {
    const cells = getLogicalCells(tr);
    const rowData = {
      rowNumber: i,
      cellCount: cells.length,
      hasHyperlink: tr.getElementsByTagName('w:hyperlink').length > 0,
    };
    
    if (i === 0) {
      const firstCellText = cells[0] ? getCellText(cells[0]) : '';
      console.log(`Row 0 (header): ${firstCellText.substring(0, 80)}`);
    } else if (i <= 3) {
      const cellTexts = cells.map(c => getCellText(c));
      console.log(`Row ${i}: ${cellTexts[0].substring(0, 30)} | ${cellTexts[1].substring(0, 30)}`);
    }
    
    rowsData.push(rowData);
  });
  
  return { table: t, rows: rowsData };
}

function getCellText(cellOrSdt) {
  const tc = cellOrSdt.nodeName === 'w:tc' ? cellOrSdt : cellOrSdt.getElementsByTagName('w:tc')[0];
  if (!tc) return '';
  const paras = tc.getElementsByTagName('w:p');
  return Array.from(paras).map(p => {
    const runs = p.getElementsByTagName('w:t');
    return Array.from(runs).map(rt => rt.textContent || '').join('');
  }).join('');
}

function checkSDTDefault(docXml) {
  console.log('\n=== SDT DEFAULT DATE CHECK ===');
  
  const doc = parseDocXml(docXml);
  const sdts = doc.getElementsByTagName('w:sdt');
  
  for (let i = 0; i < sdts.length; i++) {
    const sdt = sdts[i];
    const pr = sdt.getElementsByTagName('w:sdtPr')[0];
    if (!pr) continue;
    
    const date = pr.getElementsByTagName('w:date')[0];
    if (!date) continue;
    
    const fullDate = date.getElementsByTagName('w:fullDate')[0];
    if (!fullDate) continue;
    
    const val = fullDate.getAttribute('w:val');
    if (val && val.includes('2025-02-20')) {
      console.log(`Found w:sdt with w:fullDate="2025-02-20" at index ${i}`);
      
      const tc = sdt.parentNode;
      const tr = tc ? tc.parentNode : null;
      const tbl = tr ? tr.parentNode : null;
      
      if (tbl) {
        const grid = tbl.getElementsByTagName('w:tblGrid')[0];
        if (grid) {
          const cols = grid.getElementsByTagName('w:gridCol');
          console.log(`  In table with ${cols.length} columns`);
        }
      }
      
      return true;
    }
  }
  
  console.log('No w:sdt with 2025-02-20 found');
  return false;
}

function checkHyperlinkInT6(docXml) {
  console.log('\n=== T6 HYPERLINK CHECK ===');
  
  const doc = parseDocXml(docXml);
  const t6 = findTableBySignature(doc, 10, 14);
  
  if (!t6) {
    console.log('T6 NOT FOUND');
    return;
  }
  
  const trs = Array.from(t6.childNodes).filter(n => n.nodeName === 'w:tr');
  const allHyperlinks = t6.getElementsByTagName('w:hyperlink');
  
  console.log(`Total hyperlinks in T6: ${allHyperlinks.length}`);
  
  trs.forEach((tr, i) => {
    const hypers = tr.getElementsByTagName('w:hyperlink');
    if (hypers.length > 0) {
      console.log(`Row ${i}: ${hypers.length} hyperlink(s)`);
      for (let h = 0; h < hypers.length; h++) {
        const hyper = hypers[h];
        const rId = hyper.getAttribute('r:id');
        const runs = hyper.getElementsByTagName('w:r');
        console.log(`  Hyperlink ${h}: r:id=${rId}, ${runs.length} run(s)`);
        runs.forEach((r, ri) => {
          const t = r.getElementsByTagName('w:t')[0];
          if (t) {
            console.log(`    Run ${ri}: "${t.textContent.substring(0, 50)}..."`);
          }
        });
      }
    }
  });
}

function main() {
  console.log('=== INSPECTING TEMPLATE FOR EMPTY REPORT ===\n');
  
  const { zip } = loadZip();
  const docXml = getDocXml(zip);
  const doc = parseDocXml(docXml);
  
  const forbiddenResults = checkForbiddenStrings(docXml);
  checkSDTDefault(docXml);
  checkHyperlinkInT6(docXml);
  
  inspectSection(doc, 11, 12, 'Section 2.5 (T5) - Corrective Maintenance');
  inspectSection(doc, 10, 14, 'Section 2.6 (T6) - Schedule Realization');
  inspectSection(doc, 5, 14, 'Section 2.7 (T7) - Evidence');
  
  console.log('\n=== TEMPLATE STATUS SUMMARY ===');
  console.log('Forbidden strings check:', forbiddenResults['2025-02-20'] ? 'FAILED (2025-02-20 present)' : 'PASSED');
  console.log('The template needs to have date values and SharePoint URLs cleared for empty reports.');
}

main();

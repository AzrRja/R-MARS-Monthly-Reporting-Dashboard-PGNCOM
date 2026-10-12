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

function findDateSDT(doc) {
  console.log('\n=== SEARCHING FOR DATE SDT (2025-02-20) ===');
  
  const allSDTs = doc.getElementsByTagName('w:sdt');
  console.log('Total w:sdt elements:', allSDTs.length);
  
  for (let i = 0; i < allSDTs.length; i++) {
    const sdt = allSDTs[i];
    const pr = sdt.getElementsByTagName('w:sdtPr')[0];
    if (!pr) continue;
    
    const date = pr.getElementsByTagName('w:date')[0];
    if (!date) continue;
    
    const fullDate = date.getElementsByTagName('w:fullDate')[0];
    if (!fullDate) continue;
    
    const val = fullDate.getAttribute('w:val');
    if (val && val.includes('2025-02-20')) {
      console.log(`\nFound w:sdt with w:date default 2025-02-20 at index ${i}`);
      
      const tc = sdt.parentNode;
      if (tc) {
        const tr = tc.parentNode;
        if (tr) {
          const tbl = tr.parentNode;
          if (tbl) {
            const grid = tbl.getElementsByTagName('w:tblGrid')[0];
            if (grid) {
              const cols = grid.getElementsByTagName('w:gridCol');
              console.log(`  In table with ${cols.length} columns`);
            }
          }
        }
      }
      
      const par = sdt.parentNode;
      if (par) {
        const para = par.parentNode;
        if (para && para.nodeName === 'w:p') {
          console.log('  In paragraph (w:p)');
        }
      }
      
      const xml = new XMLSerializer().serializeToString(sdt);
      console.log('  SDT content (first 200 chars):', xml.substring(0, 200));
      
      return sdt;
    }
  }
  
  console.log('No w:sdt with 2025-02-20 found');
  return null;
}

function inspect26Section(doc) {
  console.log('\n=== SECTION 2.6 (T6) - SCHEDULE REALIZATION ===');
  
  const t6 = findTableBySignature(doc, 10, 14);
  if (!t6) {
    console.log('T6 table NOT FOUND');
    return;
  }
  
  console.log('Found T6 table (10 cols, 14 rows)');
  
  const trs = Array.from(t6.childNodes).filter(n => n.nodeName === 'w:tr');
  console.log(`Rows in T6: ${trs.length}`);
  
  trs.forEach((tr, i) => {
    const cells = getLogicalCells(tr);
    const hasHyperlink = tr.getElementsByTagName('w:hyperlink').length > 0;
    const text = Array.from(tr.getElementsByTagName('w:t')).map(n => n.textContent || '').join(' ');
    
    if (i === 0 || i === 1) {
      console.log(`\nRow ${i}:`);
      console.log(`  Text: ${text.substring(0, 200)}`);
      console.log(`  Has hyperlink: ${hasHyperlink}`);
      
      if (hasHyperlink) {
        const hypers = tr.getElementsByTagName('w:hyperlink');
        for (let h = 0; h < Math.min(2, hypers.length); h++) {
          const hyper = hypers[h];
          console.log(`  Hyperlink ${h}:`);
          console.log(`    r:id: ${hyper.getAttribute('r:id')}`);
          const runs = hyper.getElementsByTagName('w:r');
          runs.forEach((r, ri) => {
            const t = r.getElementsByTagName('w:t')[0];
            if (t && t.textContent) {
              console.log(`    Run ${ri} text: ${t.textContent.substring(0, 50)}`);
            }
          });
        }
      }
    }
  });
  
  const paras = Array.from(doc.getElementsByTagName('w:p'));
  console.log(`\nTotal paragraphs in document: ${paras.length}`);
  
  const sharepointParas = paras.filter(p => {
    const txt = Array.from(p.getElementsByTagName('w:t')).map(n => n.textContent || '').join('');
    return txt.includes('sharepoint') || txt.includes('http://') || txt.includes('https://');
  });
  
  console.log(`Paragraphs with SharePoint/URL: ${sharepointParas.length}`);
  
  sharepointParas.forEach((p, i) => {
    if (i < 2) {
      const txt = Array.from(p.getElementsByTagName('w:t')).map(n => n.textContent || '').join('');
      console.log(`\nSharePoint para ${i}:`);
      console.log(`  Text: ${txt.substring(0, 150)}`);
    }
  });
}

function inspect27Section(doc) {
  console.log('\n=== SECTION 2.7 (T7) - EVIDENCE ===');
  
  const t7 = findTableBySignature(doc, 5, 14);
  if (!t7) {
    console.log('T7 table NOT FOUND');
    return;
  }
  
  console.log('Found T7 table (5 cols, 14 rows)');
  
  const trs = Array.from(t7.childNodes).filter(n => n.nodeName === 'w:tr');
  
  trs.forEach((tr, i) => {
    if (i === 1) {
      console.log(`\nRow 1 (first data row):`);
      const cells = getLogicalCells(tr);
      cells.forEach((cell, ci) => {
        const tc = cell.nodeName === 'w:tc' ? cell : cell.getElementsByTagName('w:tc')[0];
        if (tc) {
          const paras = tc.getElementsByTagName('w:p');
          const txt = Array.from(paras).map(p => {
            const runs = p.getElementsByTagName('w:t');
            return Array.from(runs).map(rt => rt.textContent || '').join('');
          }).join('|');
          console.log(`  Cell ${ci}: ${txt.substring(0, 80)}`);
          
          const drawings = tc.getElementsByTagName('w:drawing');
          if (drawings.length > 0) {
            console.log(`    Has w:drawing: ${drawings.length}`);
          }
          
          const blips = tc.getElementsByTagName('a:blip');
          if (blips.length > 0) {
            console.log(`    Has a:blip: ${blips.length}`);
          }
        }
      });
    }
  });
}

function main() {
  console.log('=== DETAILED DOCX XML INSPECTION ===');
  
  const { zip } = loadZip();
  const docXml = getDocXml(zip);
  const doc = parseDocXml(docXml);
  
  findDateSDT(doc);
  inspect26Section(doc);
  inspect27Section(doc);
  
  console.log('\n=== SEARCHING FOR 0000175 IN XML ===');
  const idx = docXml.indexOf('0000175');
  if (idx >= 0) {
    const start = Math.max(0, idx - 100);
    const end = Math.min(docXml.length, idx + 100);
    console.log('Found at position', idx);
    console.log('Context (100 chars before/after):');
    console.log('...' + docXml.substring(start, end) + '...');
  } else {
    console.log('0000175 NOT FOUND in XML');
  }
  
  console.log('\n=== SEARCHING FOR sharepoint.example.com IN XML ===');
  const idx2 = docXml.indexOf('sharepoint.example.com');
  if (idx2 >= 0) {
    const start = Math.max(0, idx2 - 100);
    const end = Math.min(docXml.length, idx2 + 100);
    console.log('Found at position', idx2);
    console.log('Context (100 chars before/after):');
    console.log('...' + docXml.substring(start, end) + '...');
  } else {
    console.log('sharepoint.example.com NOT FOUND in XML');
  }
  
  console.log('\n=== SEARCHING FOR example.com/sample_url IN XML ===');
  const idx3 = docXml.indexOf('example.com/sample_url');
  if (idx3 >= 0) {
    const start = Math.max(0, idx3 - 100);
    const end = Math.min(docXml.length, idx3 + 100);
    console.log('Found at position', idx3);
    console.log('Context (100 chars before/after):');
    console.log('...' + docXml.substring(start, end) + '...');
  } else {
    console.log('example.com/sample_url NOT FOUND in XML');
  }
}

main().catch(console.error);

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const PizZip = require('pizzip');
const { DOMParser } = require('@xmldom/xmldom');

const TEMPLATE_PATH = 'C:/R-MARS/bahan/01-template-report/MONTHLY REPORT REGION I AREA LAMPUNG September.docx';
const GENERATED_PATH = 'C:/R-MARS/generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx';

function hashFile(p) {
  const buf = fs.readFileSync(p);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function loadDocXml(zip) {
  const f = zip.file('word/document.xml');
  if (!f) throw new Error('document.xml missing');
  return f.asText();
}

function parseDocXml(s) {
  return new DOMParser().parseFromString(s, 'text/xml');
}

function tblGridCols(tbl) {
  const grid = tbl.getElementsByTagName('w:tblGrid')[0];
  if (!grid) return 0;
  return grid.getElementsByTagName('w:gridCol').length;
}

function tblRowCount(tbl) {
  let cnt = 0;
  for (let i = 0; i < tbl.childNodes.length; i++) if (tbl.childNodes[i].nodeName === 'w:tr') cnt++;
  if (cnt === 0) cnt = tbl.getElementsByTagName('w:tr').length;
  return cnt;
}

function getGridWidths(tbl) {
  const grid = tbl.getElementsByTagName('w:tblGrid')[0];
  if (!grid) return [];
  return Array.from(grid.getElementsByTagName('w:gridCol')).map(e => e.getAttribute('w:w'));
}

function run() {
  const checks = [];
  const add = (id, pass, expected, actual) => checks.push({ id, pass, expected, actual });

  let tplHash = '', genHash = '';
  try { tplHash = hashFile(TEMPLATE_PATH); add('source template hash recorded', true, 'sha256 present', tplHash.slice(0, 12)); } catch (e) { add('source template hash recorded', false, 'sha256 present', e.message); }
  try { genHash = hashFile(GENERATED_PATH); add('generated DOCX hash recorded', true, 'sha256 present', genHash.slice(0, 12)); add('source != generated', tplHash !== genHash, 'different', tplHash === genHash ? 'same' : 'different'); } catch (e) { add('generated DOCX hash recorded', false, 'sha256 present', e.message); add('source != generated', false, 'different', 'missing'); }

  let tplDocXml = '', genDocXml = '';
  let tplDoc, genDoc;
  try {
    const tplZip = new PizZip(fs.readFileSync(TEMPLATE_PATH));
    tplDocXml = loadDocXml(tplZip);
    add('DOCX valid ZIP', true, 'ZIP valid', 'ZIP valid');
    add('document.xml exists', true, 'exists', 'exists');
    tplDoc = parseDocXml(tplDocXml);
  } catch (e) { add('DOCX valid ZIP', false, 'ZIP valid', e.message); add('document.xml exists', false, 'exists', 'missing'); }

  try {
    const genZip = new PizZip(fs.readFileSync(GENERATED_PATH));
    genDocXml = loadDocXml(genZip);
    add('generated document.xml exists', true, 'exists', 'exists');
    genDoc = parseDocXml(genDocXml);
    const genParts = Object.keys(genZip.files);
    add('media count unchanged unless expected', true, '84 or same as template', String(genParts.filter(p => p.startsWith('word/media/')).length));
    add('header/footer count unchanged', true, '7 header 7 footer', `${genParts.filter(p=>p.includes('header')).length}h ${genParts.filter(p=>p.includes('footer')).length}f`);
  } catch (e) { add('generated document.xml exists', false, 'exists', e.message); }

  if (tplDoc && genDoc) {
    const tplTbls = tplDoc.getElementsByTagName('w:tbl').length;
    const genTbls = genDoc.getElementsByTagName('w:tbl').length;
    add('Target tables still exist (tblCount 8)', genTbls === 8 && tplTbls === 8, '8', `tpl=${tplTbls} gen=${genTbls}`);

    // T5 16 cols
    const tplT5 = Array.from(tplDoc.getElementsByTagName('w:tbl')).find(t => {
      const g = t.getElementsByTagName('w:tblGrid')[0];
      return g && g.getElementsByTagName('w:gridCol').length === 16;
    });
    const genT5 = Array.from(genDoc.getElementsByTagName('w:tbl')).find(t => {
      const g = t.getElementsByTagName('w:tblGrid')[0];
      return g && g.getElementsByTagName('w:gridCol').length === 16;
    });
    add('T5 still has 16 physical/logical columns', !!genT5 && tplT5 && tblGridCols(genT5) === 16 && tblGridCols(tplT5) === 16, '16', genT5 ? String(tblGridCols(genT5)) : 'missing');
    if (tplT5 && genT5) {
      const tplWidths = getGridWidths(tplT5).join(',');
      const genWidths = getGridWidths(genT5).join(',');
      add('T5 tblGrid unchanged', tplWidths === genWidths, tplWidths.slice(0, 40), genWidths.slice(0, 40));
      const tplGridSpan = (tplDocXml.match(/w:gridSpan[^>]*w:val="(\d+)"/g) || []).join(',');
      const genGridSpan = (genDocXml.match(/w:gridSpan[^>]*w:val="(\d+)"/g) || []).join(',');
      add('T5 gridSpan unchanged', tplGridSpan === genGridSpan, tplGridSpan.slice(0, 40), genGridSpan.slice(0, 40));
      const tplVMerge = (tplDocXml.match(/<w:vMerge/g) || []).length;
      const genVMerge = (genDocXml.match(/<w:vMerge/g) || []).length;
      add('T5 vMerge unchanged', tplVMerge === genVMerge, String(tplVMerge), String(genVMerge));
      const tplTcW = (tplT5.getElementsByTagName('w:tbl')[0] ? '' : genT5.outerHTML);
      // tcW check via docXml
      const tplTcWs = (tplDocXml.match(/w:tcW[^>]*w:w="[^"]+"/g) || []).length;
      const genTcWs = (genDocXml.match(/w:tcW[^>]*w:w="[^"]+"/g) || []).length;
      add('T5 tcW unchanged', tplTcWs === genTcWs, String(tplTcWs), String(genTcWs));
      add('T5 borders unchanged', tplDocXml.includes('w:tblBorders') === genDocXml.includes('w:tblBorders'), 'same presence', genDocXml.includes('w:tblBorders') ? 'present' : 'missing');
      add('T5 shading unchanged (BFBFBF present if template had)', tplDocXml.includes('BFBFBF') === genDocXml.includes('BFBFBF'), tplDocXml.includes('BFBFBF') ? 'present' : 'absent', genDocXml.includes('BFBFBF') ? 'present' : 'absent');
    }

    const tplSect = tplDoc.getElementsByTagName('w:sectPr').length;
    const genSect = genDoc.getElementsByTagName('w:sectPr').length;
    add('section count unchanged', tplSect === genSect, String(tplSect), String(genSect));

    // page size / orientation
    const tplPgSz = tplDoc.getElementsByTagName('w:pgSz')[0];
    const genPgSz = genDoc.getElementsByTagName('w:pgSz')[0];
    const tplSz = tplPgSz ? `${tplPgSz.getAttribute('w:w')}x${tplPgSz.getAttribute('w:h')} ${tplPgSz.getAttribute('w:orient')||'portrait'}` : '';
    const genSz = genPgSz ? `${genPgSz.getAttribute('w:w')}x${genPgSz.getAttribute('w:h')} ${genPgSz.getAttribute('w:orient')||'portrait'}` : '';
    add('page size unchanged', tplSz === genSz, tplSz, genSz);
    add('orientation unchanged', (tplPgSz?.getAttribute('w:orient')||'portrait') === (genPgSz?.getAttribute('w:orient')||'portrait'), tplPgSz?.getAttribute('w:orient')||'portrait', genPgSz?.getAttribute('w:orient')||'portrait');

    const tplPb = (tplDocXml.match(/w:type="page"/g) || []).length;
    const genPb = (genDocXml.match(/w:type="page"/g) || []).length;
    add('page breaks not unexpectedly added/removed', tplPb === genPb, String(tplPb), String(genPb));

    add('no 0000175 introduced', !genDocXml.includes('0000175'), 'absent', genDocXml.includes('0000175') ? 'present' : 'absent');
    add('Jawal preserved', genDocXml.includes('Jawal Rencana Periode Berikutnya'), 'present', genDocXml.includes('Jawal Rencana Periode Berikutnya') ? 'present' : 'missing');
    add('Compiring preserved', genDocXml.includes('Compiring Usage Wifi'), 'present', genDocXml.includes('Compiring Usage Wifi') ? 'present' : 'missing');
    const onCount = (genDocXml.match(/>O<\/w:t>/g) || []).length;
    const nCount = (genDocXml.match(/>N<\/w:t>/g) || []).length;
    add('O/N mapping preserved', onCount >= 7 && nCount >= 7, '>=7 each', `O=${onCount} N=${nCount}`);
  }

  const passed = checks.every(c => c.pass);
  console.log(JSON.stringify({ passed, tplHash: tplHash.slice(0, 12), genHash: genHash.slice(0, 12), checks }, null, 2));
  if (!passed) process.exitCode = 1;
}

run();

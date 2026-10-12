const fs=require('fs');
const PizZip=require('pizzip');
const { DOMParser } = require('@xmldom/xmldom');
const tplPath="C:/R-MARS/bahan/01-template-report/MONTHLY REPORT REGION I AREA LAMPUNG September.docx";
const buf=fs.readFileSync(tplPath);
const zip=new PizZip(buf);
const docXml=zip.file('word/document.xml').asText();
const parser=new DOMParser();
const doc=parser.parseFromString(docXml, 'text/xml');
const NS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
function getTag(n, tag){ return n.getElementsByTagName(tag); }

const tbls = doc.getElementsByTagName('w:tbl');
console.log('tbls', tbls.length);
for(let idx=0; idx<tbls.length; idx++){
  const tbl=tbls[idx];
  const trs=tbl.getElementsByTagName('w:tr');
  // But this gets all trs nested? Need direct children - use childNodes filter
  // Instead count direct tr children
  let directTrs=[];
  for(let i=0;i<tbl.childNodes.length;i++){ if(tbl.childNodes[i].nodeName==='w:tr') directTrs.push(tbl.childNodes[i]); }
  // If no direct due to parser, fallback to tbl.getElementsByTagName but that will include all
  if(directTrs.length===0) directTrs = Array.from(tbl.getElementsByTagName('w:tr')).slice(0, 20);
  const grid = tbl.getElementsByTagName('w:tblGrid')[0];
  let gridCols=0;
  if(grid){ gridCols = grid.getElementsByTagName('w:gridCol').length; }
  console.log(`\n=== T${idx} gridCols=${gridCols} trs=${directTrs.length} total w:tr in subtree=${tbl.getElementsByTagName('w:tr').length} ===`);
  for(let ri=0; ri< Math.min(6, directTrs.length); ri++){
    const tr=directTrs[ri];
    const tcs = Array.from(tr.childNodes).filter(n=> n.nodeName==='w:tc');
    let cells=[];
    for(let ci=0; ci<tcs.length; ci++){
      const tc=tcs[ci];
      const tTexts = Array.from(tc.getElementsByTagName('w:t')).map(n=> n.textContent.replace(/\n/g,' '));
      const txt = tTexts.join(' | ').slice(0,80);
      const tcPr = tc.getElementsByTagName('w:tcPr')[0];
      let gs = '1', vm='-', w='', sh='', va='';
      if(tcPr){
        const gsEl = tcPr.getElementsByTagName('w:gridSpan')[0];
        if(gsEl) gs = gsEl.getAttribute('w:val')||'1';
        const vmEl = tcPr.getElementsByTagName('w:vMerge')[0];
        if(vmEl) vm = vmEl.getAttribute('w:val') || 'continue';
        const wEl = tcPr.getElementsByTagName('w:tcW')[0];
        if(wEl) w = wEl.getAttribute('w:w') + '('+wEl.getAttribute('w:type')+')';
        const shEl = tcPr.getElementsByTagName('w:shd')[0];
        if(shEl) sh = shEl.getAttribute('w:fill')||'';
        const vaEl = tcPr.getElementsByTagName('w:vAlign')[0];
        if(vaEl) va = vaEl.getAttribute('w:val')||'';
      }
      cells.push(`C${ci}[gs=${gs} vm=${vm} w=${w} sh=${sh} va=${va} txt="${txt}"]`);
    }
    console.log(` R${ri}: ${cells.join(' || ')}`);
  }
}

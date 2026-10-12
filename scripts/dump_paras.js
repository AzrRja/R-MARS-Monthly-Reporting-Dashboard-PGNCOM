const fs=require('fs');
const PizZip=require('pizzip');
const { DOMParser } = require('@xmldom/xmldom');
const tpl="C:/R-MARS/bahan/01-template-report/MONTHLY REPORT REGION I AREA LAMPUNG September.docx";
const zip=new PizZip(fs.readFileSync(tpl));
const docXml=zip.file('word/document.xml').asText();
const parser=new DOMParser();
const doc=parser.parseFromString(docXml,'text/xml');
const paras=doc.getElementsByTagName('w:p');
console.log('paras', paras.length);
for(let i=0;i<paras.length;i++){
  const p=paras[i];
  const ts=Array.from(p.getElementsByTagName('w:t')).map(n=> n.textContent.replace(/\n/g,' '));
  const txt=ts.join('').slice(0,120);
  if(txt.includes('REGION')||txt.includes('LAMPUNG')||txt.includes('Periode')||txt.includes('PGN')||txt.includes('Kontrak')||txt.includes('September')||txt.includes('2026')) console.log(`P${i} "${txt}"`);
}
for(let i=0;i<Math.min(15, paras.length); i++){
  const p=paras[i];
  const ts=Array.from(p.getElementsByTagName('w:t')).map(n=> n.textContent);
  const txt=ts.join('').trim().slice(0,120);
  if(txt) console.log(`P${i} [${p.getAttribute('w:rsidR')||''}] "${txt}"`);
}

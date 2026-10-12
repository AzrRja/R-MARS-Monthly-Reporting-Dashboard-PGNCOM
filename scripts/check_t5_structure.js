const fs=require('fs');
const PizZip=require('pizzip');
const { DOMParser } = require('@xmldom/xmldom');
const tpl="C:/R-MARS/bahan/01-template-report/MONTHLY REPORT REGION I AREA LAMPUNG September.docx";
const zip=new PizZip(fs.readFileSync(tpl));
const xml=zip.file('word/document.xml').asText();
const parser=new DOMParser();
const doc=parser.parseFromString(xml,'text/xml');
const tbls=doc.getElementsByTagName('w:tbl');
const t5=tbls[5];
const trs=Array.from(t5.childNodes).filter(n=> n.nodeName==='w:tr');
console.log('t5 trs', trs.length);
trs.forEach((tr, ri)=>{
  const children=Array.from(tr.childNodes).filter(n=> n.nodeType===1);
  const names=children.map(c=> c.nodeName);
  console.log(`R${ri} children=${names.join(',')} childCount=${children.length}`);
  if(ri>=3 && ri<=5){
    children.forEach((ch, ci)=>{
      if(ch.nodeName==='w:sdt'){
        console.log(`  C${ci} is w:sdt`);
        const sdtContent=Array.from(ch.childNodes).find(n=> n.nodeName==='w:sdtContent');
        if(sdtContent){
          const tcList=Array.from(sdtContent.childNodes).filter(n=> n.nodeName==='w:tc');
          console.log(`    sdtContent has ${tcList.length} w:tc`);
          tcList.forEach((tc, idx)=>{
            const ts=Array.from(tc.getElementsByTagName('w:t')).map(n=> n.textContent);
            console.log(`      tc${idx} t="${ts.join('').slice(0,40)}"`);
          });
        }
        // also check sdtPr checkbox
        const pr=Array.from(ch.childNodes).find(n=> n.nodeName==='w:sdtPr');
        if(pr){
          const cb=pr.getElementsByTagName('w14:checkbox')[0];
          if(cb) {
            const checked=cb.getElementsByTagName('w14:checked')[0];
            console.log(`    checkbox checked=${checked ? checked.getAttribute('w14:val') : '?'}`);
          }
        }
      } else if(ch.nodeName==='w:tc'){
        const ts=Array.from(ch.getElementsByTagName('w:t')).map(n=> n.textContent);
        console.log(`  C${ci} is w:tc t="${ts.join('').slice(0,40)}"`);
      } else {
        console.log(`  C${ci} is ${ch.nodeName}`);
      }
    });
  }
});

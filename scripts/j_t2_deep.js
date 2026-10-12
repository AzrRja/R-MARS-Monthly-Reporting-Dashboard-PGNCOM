const fs=require('fs');
const PizZip=require('pizzip');
const { DOMParser } = require('@xmldom/xmldom');
const zip=new PizZip(fs.readFileSync("C:/R-MARS/bahan/01-template-report/MONTHLY REPORT REGION I AREA LAMPUNG September.docx"));
const xml=zip.file('word/document.xml').asText();
const parser=new DOMParser();
const doc=parser.parseFromString(xml,'text/xml');
const tbls=doc.getElementsByTagName('w:tbl');
const t2=tbls[2];
const trs=Array.from(t2.childNodes).filter(n=> n.nodeName==='w:tr');
console.log('t2 trs direct', trs.length);
trs.forEach((tr,i)=>{
  const kids=Array.from(tr.childNodes).filter(n=> n.nodeType===1);
  console.log(`R${i} direct children=${kids.map(c=>c.nodeName).join(',')} count=${kids.length}`);
  kids.forEach((k,ci)=>{
    if(k.nodeName==='w:sdt'){
      const inner=Array.from(k.childNodes).map(n=> n.nodeName);
      console.log(`  C${ci} w:sdt children=${inner.join(',')}`);
      const content=Array.from(k.childNodes).find(n=> n.nodeName==='w:sdtContent');
      if(content){
        const inner2=Array.from(content.childNodes).filter(n=> n.nodeType===1);
        console.log(`    sdtContent children=${inner2.map(n=>n.nodeName).join(',')}`);
        inner2.forEach(n=>{
          if(n.nodeName==='w:sdt'){
            console.log(`      nested w:sdt`);
            const c2=Array.from(n.childNodes).find(x=> x.nodeName==='w:sdtContent');
            if(c2){
              const tc=c2.getElementsByTagName('w:tc')[0];
              if(tc){
                const t=Array.from(tc.getElementsByTagName('w:t')).map(x=> x.textContent).join('');
                console.log(`        nested tc t="${t.slice(0,30)}"`);
              }
            }
          } else if(n.nodeName==='w:tc'){
            const t=Array.from(n.getElementsByTagName('w:t')).map(x=> x.textContent).join('');
            console.log(`      tc t="${t.slice(0,30)}"`);
          }
        });
      }
    } else if(k.nodeName==='w:tc'){
      const t=Array.from(k.getElementsByTagName('w:t')).map(x=> x.textContent).join('');
      console.log(`  C${ci} w:tc t="${t.slice(0,30)}"`);
    }
  });
  if(i>2) return;
});

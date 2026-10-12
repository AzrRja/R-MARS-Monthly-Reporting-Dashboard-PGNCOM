const fs=require('fs');
const PizZip=require('pizzip');
const zip=new PizZip(fs.readFileSync("C:/R-MARS/bahan/01-template-report/MONTHLY REPORT REGION I AREA LAMPUNG September.docx"));
const xml=zip.file('word/document.xml').asText();
const tables=xml.match(/<w:tbl[\s\S]*?<\/w:tbl>/g);
console.log('tables',tables.length);
const t2=tables[2];
console.log('t2 len',t2.length);
const trs=t2.match(/<w:tr[\s\S]*?<\/w:tr>/g);
console.log('trs',trs.length);
trs.forEach((tr,i)=>{
  const tcs=tr.match(/<w:tc\b/g)||[];
  const ts=[...tr.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map(m=> m[1].slice(0,30));
  console.log(`R${i} tcs=${tcs.length} t=${ts.join('|').slice(0,120)}`);
  if(i===1) console.log(tr.slice(0,4000));
});

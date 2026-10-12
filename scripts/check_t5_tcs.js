const fs=require('fs');
const PizZip=require('pizzip');
const tpl="C:/R-MARS/bahan/01-template-report/MONTHLY REPORT REGION I AREA LAMPUNG September.docx";
const zip=new PizZip(fs.readFileSync(tpl));
const xml=zip.file('word/document.xml').asText();
const tbls=xml.split(/<w:tbl\b/);
console.log('tbls',tbls.length-1);
for(let idx=0; idx<tbls.length; idx++){
  const seg='<w:tbl'+tbls[idx];
  const tblMatch=seg.match(/<w:tbl[\s\S]*?(?=<w:tbl\b|$)/);
  // Use split to get this tbl's xml up to next tbl
  const tblXml = '<w:tbl'+tbls[idx+1]?.split(/<w:tbl\b/)[0] || '';
}
const parts=xml.split(/<w:tbl>/);
const tblRawList = xml.match(/<w:tbl[\s\S]*?<\/w:tbl>/g);
console.log('tblRawList', tblRawList.length);
tblRawList.forEach((tbl, i)=>{
  const trs = tbl.match(/<w:tr[\s\S]*?<\/w:tr>/g) || [];
  console.log(`\nT${i} trs=${trs.length}`);
  trs.slice(0,6).forEach((tr, ri)=>{
    const tcs = tr.match(/<w:tc\b/g) || [];
    const txts = [...tr.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map(m=> m[1].slice(0,20));
    console.log(` R${ri} tcs=${tcs.length} txts=${txts.join('|').slice(0,80)}`);
    if(i===5 && ri>=3){
      console.log(tr.slice(0,1500));
    }
  });
});

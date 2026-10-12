const fs=require('fs');
const PizZip=require('pizzip');
const tpl="C:/R-MARS/bahan/01-template-report/MONTHLY REPORT REGION I AREA LAMPUNG September.docx";
const zip=new PizZip(fs.readFileSync(tpl));
const xml=zip.file('word/document.xml').asText();
const parts=xml.split(/<w:tbl\b/);
console.log('parts',parts.length-1);
for(let i=0;i<parts.length;i++){
  if(i===6){
    const seg=parts[i].slice(0,8000);
    console.log('--- T5 raw start ---');
    console.log(seg.slice(0,4000));
    console.log('\n--- extract tr count ---');
    const trs=seg.match(/<w:tr\b/g);
    console.log(trs?trs.length:0);
    const gridMatch=seg.match(/<w:tblGrid>[\s\S]*?<\/w:tblGrid>/);
    console.log(gridMatch?gridMatch[0].slice(0,500):'no grid');
    // Find R3 raw
    const trsSplit=seg.split(/<w:tr\b/);
    if(trsSplit.length>4){
      console.log('\n--- R3 raw ---');
      console.log('<w:tr'+trsSplit[4].slice(0,3000));
    }
  }
}

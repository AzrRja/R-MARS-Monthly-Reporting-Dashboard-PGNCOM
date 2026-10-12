const fs=require('fs'),crypto=require('crypto');
const PizZip=require('pizzip');
const tplPath="C:/R-MARS/bahan/01-template-report/MONTHLY REPORT REGION I AREA LAMPUNG September.docx";
const buf=fs.readFileSync(tplPath);
const hash=crypto.createHash('sha256').update(buf).digest('hex');
const zip=new PizZip(buf);
const docXml=zip.file('word/document.xml').asText();
const rels=zip.file('word/_rels/document.xml.rels') ? zip.file('word/_rels/document.xml.rels').asText() : '';
const parts=Object.keys(zip.files);
function countRe(re){ return (docXml.match(re)||[]).length; }
const tblCount=countRe(/<w:tbl\b/g);
const sectCount=countRe(/<w:sectPr\b/g);
const pbCount=countRe(/w:type="page"/g);
const tblGrids=[...docXml.matchAll(/<w:tblGrid>([\s\S]*?)<\/w:tblGrid>/g)];
let tblInfos=[];
for(let i=0;i<tblGrids.length;i++){
  const gridXml=tblGrids[i][0];
  const cols=[...gridXml.matchAll(/w:w="([^"]+)"/g)].map(m=>m[1]);
  tblInfos.push({idx:i, gridCols: cols.length, widths: cols.slice(0,4), widthsFull: cols});
}
const tblRows=[...docXml.matchAll(/<w:tbl\b[\s\S]*?<\/w:tbl>/g)];
let tblRowCounts=[];
for(let i=0;i<tblRows.length;i++){
  const rows=(tblRows[i][0].match(/<w:tr\b/g)||[]).length;
  tblRowCounts.push(rows);
}
// T5 signature detection: gridCols 16
const t5Idx=tblInfos.findIndex(t=>t.gridCols===16);
let t5Detail=null;
if(t5Idx!==-1){
  const t5Xml=tblRows[t5Idx][0];
  const gridSpanVals=[...t5Xml.matchAll(/w:gridSpan[^>]*w:val="(\d+)"/g)].map(m=>m[1]);
  const vMergeVals=[...t5Xml.matchAll(/<w:vMerge[^>]*>/g)].map(m=>m[0].slice(0,80));
  const tcWs=[...t5Xml.matchAll(/<w:tcW[^>]*w:w="([^"]+)"[^>]*w:type="([^"]+)"/g)].map(m=>({w:m[1],type:m[2]}));
  const rHeights=[...t5Xml.matchAll(/w:trHeight[^>]*w:val="([^"]+)"[^>]*w:hRule="([^"]+)"/g)].map(m=>({val:m[1],rule:m[2]}));
  t5Detail={idx:t5Idx, gridSpanVals: gridSpanVals.slice(0,20), vMergeCount: vMergeVals.length, tcWsample: tcWs.slice(0,6), trHeights: rHeights.slice(0,6)};
}
const mediaCount=parts.filter(p=>p.startsWith('word/media/')).length;
const headerCount=parts.filter(p=>p.includes('header')).length;
const footerCount=parts.filter(p=>p.includes('footer')).length;
console.log(JSON.stringify({hash, docXmlSize: docXml.length, tblCount, tblRowCounts, sectCount, pbCount, mediaCount, headerCount, footerCount, partsTotal: parts.length, tblInfos, t5Detail}, null, 2));
fs.writeFileSync('C:/R-MARS/tmp_j_inventory.json', JSON.stringify({hash, docXmlSize: docXml.length, tblCount, tblRowCounts, sectCount, pbCount, mediaCount, headerCount, footerCount, partsTotal: parts.length, tblInfos, t5Detail}, null, 2));

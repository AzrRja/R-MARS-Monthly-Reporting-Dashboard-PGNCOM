const fs=require('fs'), path=require('path'), crypto=require('crypto');
const PizZip=require('pizzip');
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');
const { PrismaClient } = require('@prisma/client');

const TEMPLATE_PATH="C:/R-MARS/bahan/01-template-report/MONTHLY REPORT REGION I AREA LAMPUNG September.docx";

function loadTemplate(){
  const buf=fs.readFileSync(TEMPLATE_PATH);
  const hash=crypto.createHash('sha256').update(buf).digest('hex');
  const zip=new PizZip(buf);
  return {zip, hash, buf, docXml: zip.file('word/document.xml').asText()};
}
function parseDocXml(s){ return new DOMParser().parseFromString(s,'text/xml'); }
function serializeDocXml(d){ return new XMLSerializer().serializeToString(d); }
function findTablesByGridCols(doc, gridCols){
  const tbls=Array.from(doc.getElementsByTagName('w:tbl'));
  return tbls.filter(tbl=>{
    const grid=tbl.getElementsByTagName('w:tblGrid')[0];
    if(!grid) return false;
    return grid.getElementsByTagName('w:gridCol').length===gridCols;
  });
}
function findTableBySignature(doc, gridCols, rows){
  const cands=findTablesByGridCols(doc, gridCols);
  for(const tbl of cands){
    const trs=Array.from(tbl.childNodes).filter(n=> n.nodeName==='w:tr');
    const cnt=trs.length || tbl.getElementsByTagName('w:tr').length;
    if(cnt===rows) return tbl;
  }
  return cands[0]||null;
}
function findDeepTc(cellOrSdt){
  if(cellOrSdt.nodeName==='w:tc') return cellOrSdt;
  const tcs=cellOrSdt.getElementsByTagName('w:tc');
  return tcs[0]||null;
}
function setCellText(cellOrSdt, text){
  const tc=findDeepTc(cellOrSdt);
  if(!tc) return;
  let p=tc.getElementsByTagName('w:p')[0];
  if(!p){ p=tc.ownerDocument.createElement('w:p'); tc.appendChild(p); }
  let r=p.getElementsByTagName('w:r')[0];
  if(!r){ r=p.ownerDocument.createElement('w:r'); p.appendChild(r); }
  let t=r.getElementsByTagName('w:t')[0];
  if(!t){ t=r.ownerDocument.createElement('w:t'); t.setAttribute('xml:space','preserve'); r.appendChild(t); }
  Array.from(r.getElementsByTagName('w:t')).slice(1).forEach(n=> n.parentNode.removeChild(n));
  Array.from(p.getElementsByTagName('w:r')).slice(1).forEach(n=> n.parentNode.removeChild(n));
  t.textContent=text;
}
function setSdtCheckbox(sdt, checked){
  const pr=Array.from(sdt.childNodes).find(n=> n.nodeName==='w:sdtPr');
  if(!pr) return;
  const cb=pr.getElementsByTagName('w14:checkbox')[0];
  if(!cb) return;
  const el=cb.getElementsByTagName('w14:checked')[0];
  if(el) el.setAttribute('w14:val', checked?'1':'0');
}
function getLogicalCells(tr){
  return Array.from(tr.childNodes).filter(n=> n.nodeName==='w:tc' || n.nodeName==='w:sdt');
}
function getCellText(cellOrSdt){
  const tc=findDeepTc(cellOrSdt);
  if(!tc) return '';
  return Array.from(tc.getElementsByTagName('w:t')).map(n=> n.textContent||'').join('');
}
function updatePeriode(doc, label){
  const paras=Array.from(doc.getElementsByTagName('w:p'));
  for(const p of paras){
    const txt=Array.from(p.getElementsByTagName('w:t')).map(n=> n.textContent||'').join('');
    if(txt.includes('Periode:')){
      const ts=Array.from(p.getElementsByTagName('w:t'));
      if(ts.length===0) continue;
      const full=ts.map(n=> n.textContent||'').join('');
      if(full.includes('Periode:')){
        const last=ts[ts.length-1];
        last.textContent=`Periode: ${label}`;
        ts.slice(0,-1).forEach(n=> n.textContent='');
      }
      break;
    }
  }
}

async function main(){
  const prisma=new PrismaClient();
  const report=await prisma.report.findFirst({ orderBy:{ createdAt:'desc' }});
  if(!report){ console.error('no report'); process.exit(1); }
  console.log('report', report.id, report.area, report.periodStart.toISOString().slice(0,10), report.periodEnd.toISOString().slice(0,10));
  const reportDevices=await prisma.reportDevice.findMany({ where:{ reportId: report.id }, orderBy:{ subscribeNumberRaw:'asc' }});
  console.log('snapshot devices', reportDevices.length, reportDevices.map(d=>d.subscribeNumberRaw).join(','));
  const {zip, hash:sourceHash, docXml} = loadTemplate();
  console.log('sourceHash', sourceHash.slice(0,12), 'docXml', docXml.length);
  const doc=parseDocXml(docXml);
  // validate before
  const tblCount=(docXml.match(/<w:tbl\b/g)||[]).length;
  console.log('tblCount before', tblCount);

  const periodLabel=`${report.periodStart.toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})} s.d. ${report.periodEnd.toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})}`;
  updatePeriode(doc, periodLabel);
  console.log('periodLabel', periodLabel);

  // T2 Section 2.1
  const t2=findTableBySignature(doc,7,14);
  if(!t2) throw new Error('T2 not found');
  const t2trs=Array.from(t2.childNodes).filter(n=> n.nodeName==='w:tr');
  const t2data=t2trs.slice(1);
  for(let i=0;i<t2data.length;i++){
    const tr=t2data[i]; const d=reportDevices[i]; if(!d) continue;
    const cells=getLogicalCells(tr);
    if(cells[1]) setCellText(cells[1], d.aliasRaw);
    if(cells[0]) {
      const cur=getCellText(cells[0]).trim();
      if(!cur) setCellText(cells[0], String(i+1));
    }
  }
  console.log('T2 injected');

  // T3 Section 2.2
  const t3=findTableBySignature(doc,4,15);
  if(t3){
    const trs=Array.from(t3.childNodes).filter(n=> n.nodeName==='w:tr');
    const data=trs.slice(1,14);
    for(let i=0;i<data.length;i++){
      const tr=data[i]; const d=reportDevices[i]; if(!d) continue;
      const cells=getLogicalCells(tr);
      if(cells[0]) { if(!getCellText(cells[0]).trim()) setCellText(cells[0], String(i+1)); }
      if(cells[1]) setCellText(cells[1], d.aliasRaw);
      if(cells[2]) setCellText(cells[2], d.subscribeNumberRaw);
    }
    console.log('T3 injected');
  }

  // T4 Section 2.3 — raw sensitive, only alias
  const t4=findTableBySignature(doc,10,14);
  if(t4){
    const trs=Array.from(t4.childNodes).filter(n=> n.nodeName==='w:tr');
    const data=trs.slice(1);
    for(let i=0;i<data.length;i++){
      const tr=data[i]; const d=reportDevices[i]; if(!d) continue;
      const cells=getLogicalCells(tr);
      if(cells[1]) setCellText(cells[1], d.aliasRaw);
    }
    console.log('T4 injected alias only');
  }

  // T5 Section 2.4 PRIMARY — 16 cols, 13 data rows
  const t5=findTableBySignature(doc,16,16);
  if(!t5) throw new Error('T5 not found');
  const t5trs=Array.from(t5.childNodes).filter(n=> n.nodeName==='w:tr');
  const t5data=t5trs.slice(3);
  console.log('T5 data rows', t5data.length);
  for(let i=0;i<t5data.length;i++){
    const tr=t5data[i]; const d=reportDevices[i]; if(!d) continue;
    const cells=getLogicalCells(tr);
    if(cells.length!==16) throw new Error(`T5 row ${i+3} logical cells ${cells.length} expected 16`);
    if(cells[1]) setCellText(cells[1], d.aliasRaw);
    if(cells[0]) { if(!getCellText(cells[0]).trim()) setCellText(cells[0], String(i+1)); }
    const sdtCells=cells.slice(2);
    for(const sdt of sdtCells){
      setSdtCheckbox(sdt, false);
    }
  }
  console.log('T5 injected');

  // T6 Section 2.5 — keep empty
  // T7 Section 2.7
  const t7=findTableBySignature(doc,5,14);
  if(t7){
    const trs=Array.from(t7.childNodes).filter(n=> n.nodeName==='w:tr');
    const data=trs.slice(1);
    for(let i=0;i<data.length;i++){
      const tr=data[i]; const d=reportDevices[i];
      const cells=getLogicalCells(tr);
      if(cells[0] && !getCellText(cells[0]).trim()) setCellText(cells[0], String(i+1));
      if(cells[1] && d) setCellText(cells[1], d.aliasRaw);
      if(cells[2]) setCellText(cells[2], '');
      if(cells[3]) setCellText(cells[3], '');
      if(cells[4]) setCellText(cells[4], '');
    }
    console.log('T7 injected');
  }

  const newXml=serializeDocXml(doc);
  const outDir=path.join(process.cwd(),'generated');
  fs.mkdirSync(outDir,{recursive:true});
  const safeArea=report.area.replace(/[^A-Za-z0-9]/g,'-');
  const fname=`R-MARS_REGION-I_${safeArea}_September-2026_v${report.reportVersion}.docx`;
  const outPath=path.join(outDir, fname);
  zip.file('word/document.xml', newXml);
  const outBuf=zip.generate({type:'nodebuffer'});
  fs.writeFileSync(outPath, outBuf);
  const genHash=crypto.createHash('sha256').update(outBuf).digest('hex');
  console.log('generated', outPath);
  console.log('generatedHash', genHash.slice(0,12));
  console.log('sourceHash', sourceHash.slice(0,12));

  // create ReportFile if not exists
  const existing=await prisma.reportFile.findFirst({ where:{ reportId: report.id, fileName: fname }});
  let rf=null;
  if(!existing){
    rf=await prisma.reportFile.create({ data:{ reportId: report.id, fileType:'DOCX', fileName: fname, objectKey: outPath, templateVersion: sourceHash, fileSize: outBuf.length }});
    console.log('ReportFile created', rf.id);
  } else {
    console.log('ReportFile exists', existing.id);
  }

  // quick validation
  const zip2=new PizZip(outBuf);
  const docXml2=zip2.file('word/document.xml').asText();
  const tblCount2=(docXml2.match(/<w:tbl\b/g)||[]).length;
  const sectCount2=(docXml2.match(/<w:sectPr\b/g)||[]).length;
  console.log('tblCount after', tblCount2, 'sectCount after', sectCount2);
  console.log('has 0000175', docXml2.includes('0000175')? 'FAIL':'PASS');
  console.log('Jawal', docXml2.includes('Jawal Rencana Periode Berikutnya')? 'PASS':'FAIL');
  console.log('Compiring', docXml2.includes('Compiring Usage Wifi')? 'PASS':'FAIL');
  console.log('O/N', (docXml2.match(/>O<\/w:t>/g)||[]).length, (docXml2.match(/>N<\/w:t>/g)||[]).length);

  await prisma.$disconnect();
}
main().catch(e=>{ console.error(e); process.exit(1); });

function serializeDocXml(doc){
  const { XMLSerializer } = require('@xmldom/xmldom');
  return new XMLSerializer().serializeToString(doc);
}

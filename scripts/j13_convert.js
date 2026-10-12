const fs=require('fs'), path=require('path');
const http=require('http');

async function convert(inputPath, outputPath){
  const FormData = (await import('formdata-node')).FormData;
  const { File } = await import('formdata-node');
  // Use native fetch if available (Node 18+)
  const buf=fs.readFileSync(inputPath);
  const form=new FormData();
  // Node fetch FormData from formdata-node needs Blob
  const { Blob } = require('buffer');
  const blob=new Blob([buf], {type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  form.set('files', blob, path.basename(inputPath));
  // Use Got Http? Try with fetch
  const res=await fetch('http://localhost:3000/forms/libreoffice/convert', { method:'POST', body: form });
  if(!res.ok){ const txt=await res.text(); throw new Error(`convert failed ${res.status} ${txt.slice(0,500)}`); }
  const outBuf=Buffer.from(await res.arrayBuffer());
  fs.mkdirSync(path.dirname(outputPath),{recursive:true});
  fs.writeFileSync(outputPath, outBuf);
  console.log(`converted ${path.basename(inputPath)} -> ${path.basename(outputPath)} ${outBuf.length} bytes status ${res.status}`);
  return outBuf.length;
}

async function main(){
  // Try simple fetch FormData via undici
  // Check Node version fetch support
  const tpl="C:/R-MARS/bahan/01-template-report/MONTHLY REPORT REGION I AREA LAMPUNG September.docx";
  const gen="C:/R-MARS/generated/R-MARS_REGION-I_LAMPUNG_September-2026_v1.docx";
  const outTpl="C:/R-MARS/generated/visual/template_SOURCE_September_2026.pdf";
  const outGen="C:/R-MARS/generated/visual/generated_LAMPUNG_September-2026_v1.pdf";
  try{
    await convert(tpl, outTpl);
  }catch(e){ console.error('tpl convert error', e.message); }
  try{
    await convert(gen, outGen);
  }catch(e){ console.error('gen convert error', e.message); }
}
main().catch(e=>{ console.error(e); process.exit(1); });

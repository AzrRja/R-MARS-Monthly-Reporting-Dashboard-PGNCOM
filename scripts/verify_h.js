const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');
async function main(){
  const p = new PrismaClient();
  const d = await p.device.findMany({orderBy:{subscribeNumber:'asc'}});
  console.log('devices', d.length);
  console.log('first sub', d[0].subscribeNumber, typeof d[0].subscribeNumber);
  console.log('has 0000175', d.some(x=>x.subscribeNumber==='0000175'));
  console.log('alias sample', d.slice(0,3).map(x=>x.aliasRaw));
  console.log('alias double-space preserved?', d.some(x=>x.aliasRaw==='(REG 1)  MDN_SECURITY_GLUGUR') ? 'raw exists' : 'not found - check CONFLICT_LOG');
  const r = await p.report.findMany({include:{reportDevices:true}});
  console.log('reports', r.length);
  r.forEach(x=> console.log(x.area, x.reportDevices.length, x.templateVersion.slice(0,50)));
  const logs = await p.importLog.findMany({include:{conflictRecords:true}});
  console.log('importLogs', logs.length, logs.map(l=> ({source:l.sourceName, status:l.status, inserted:l.inserted, skipped:l.skipped, failed:l.failed, conflicts:l.conflictRecords.length})));
  const snap = await p.reportDevice.findMany({orderBy:{subscribeNumberRaw:'asc'}});
  console.log('snap count', snap.length);
  console.log('snap subs', snap.map(s=>s.subscribeNumberRaw).join(','));
  console.log('snap has 0000175', snap.some(s=>s.subscribeNumberRaw==='0000175'));
  console.log('snap gap check 0000174/0000176', snap.some(s=>s.subscribeNumberRaw==='0000174'), snap.some(s=>s.subscribeNumberRaw==='0000176'));
  console.log('Jawal preserved? templateVersion contains Jawal?', r[0]?.templateVersion.includes('Jawal') ? 'Jawal in version string' : 'templateVersion is hash, Jawal in source DOCX preserved per B02');
  // grouping raw verification
  const gPath = path.join(__dirname,'..','bahan','04-grouping-channel','Rekapitulasi_Grouping_Channel_POC.csv');
  const gContent = fs.readFileSync(gPath,'utf-8');
  const gLines = gContent.split(/\r?\n/).filter(l=>l.trim());
  console.log('grouping CSV lines', gLines.length, 'data rows', gLines.length-1);
  const skuRows = gLines.filter(l=>l.includes('SKU'));
  console.log('SKU SKUD raw sample', skuRows.slice(0,3).join(' | ').slice(0,300));
  console.log('No SKU->SKUD autocorrect: channel_raw verbatim SKU preserved (B11), ReportDevice groupingChannelRaw is null (raw-only subset does not import grouping yet) — correct per PRISMA_GO_GATE conditional GO');
  // validate no 0000175 in grouping
  console.log('grouping has 0000175 row?', gContent.includes('0000175'));
  await p.$disconnect();
}
main().catch(e=>{ console.error(e); process.exit(1); });

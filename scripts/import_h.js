const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

function parseCsvHeaders(line){
  const headers=[]; let cur=''; let inQ=false;
  for(const ch of line){ if(ch==='"') inQ=!inQ; else if(ch===',' && !inQ){ headers.push(cur.trim().replace(/^"|"$/g,'')); cur=''; } else cur+=ch; }
  headers.push(cur.trim().replace(/^"|"$/g,''));
  return headers;
}
function parseCsvFile(p){
  const content = fs.readFileSync(p,'utf-8');
  const hash = crypto.createHash('sha256').update(content).digest('hex');
  const lines = content.split(/\r?\n/).filter(l=>l.trim().length>0);
  if(lines.length<2) return {headers:[], rows:[], hash};
  const headers = parseCsvHeaders(lines[0]);
  const rows=[];
  for(let i=1;i<lines.length;i++){
    const vals=[]; let cur=''; let inQ=false;
    for(const ch of lines[i]){ if(ch==='"') inQ=!inQ; else if(ch===',' && !inQ){ vals.push(cur.trim().replace(/^"|"$/g,'')); cur=''; } else cur+=ch; }
    vals.push(cur.trim().replace(/^"|"$/g,''));
    const rec={}; headers.forEach((h,idx)=> rec[h]=(vals[idx]??'').trim());
    rows.push(rec);
  }
  return {headers, rows, hash};
}
function normalizeAlias(raw){ return raw.replace(/^\s+|\s+$/g,'').replace(/\s+/g,' '); }
function validateRow(raw){
  const errs=[];
  const alias=(raw['Alias']??'').trim(); if(!alias) errs.push('Alias required');
  const sn=(raw['Serial Number (SN)']??'').trim(); if(!sn) errs.push('SN required');
  const sub=(raw['Subscribe Number']??'').trim();
  if(!sub) errs.push('Subscribe required'); else if(!/^\d{7}$/.test(sub)) errs.push('Subscribe must be 7 digits STRING');
  const gsm=(raw['GSM Number']??'').trim();
  const gsmN = (!gsm || gsm==='-' ? null : gsm);
  if(gsmN && !/^08\d{8,11}$/.test(gsmN)) errs.push('GSM invalid');
  const loc=(raw['Lokasi']??'').trim(); if(!loc) errs.push('Lokasi required');
  const rt=(raw['Tipe Radio POC']??'').trim(); if(!rt) errs.push('Tipe Radio POC required');
  const imei1=(raw['IMEI 1']??'').trim();
  if(imei1 && imei1!=='-' && !/^\d{15}$/.test(imei1)) errs.push('IMEI1 15 digits or "-"');
  const imei2=(raw['IMEI 2']??'').trim();
  if(imei2 && imei2!=='-' && !/^\d{15}$/.test(imei2)) errs.push('IMEI2');
  return errs;
}

async function main(){
  const prisma = new PrismaClient();
  const csvPath = path.join(__dirname,'..','bahan','03-master-device','Rekapitulasi_Perangkat_Radio_POC.csv');
  const gPath = path.join(__dirname,'..','bahan','04-grouping-channel','Rekapitulasi_Grouping_Channel_POC.csv');
  const {headers, rows, hash} = parseCsvFile(csvPath);
  console.log('Device headers', headers);
  console.log('Expected check', ['Lokasi','Alias','Tipe Radio POC','Serial Number (SN)','Subscribe Number','GSM Number','IMEI 1','IMEI 2'].every(h=>headers.includes(h)));
  console.log('total', rows.length);
  const has175 = rows.some(r=>r['Subscribe Number']?.trim()==='0000175');
  console.log('has0000175', has175);
  console.log('has0000174', rows.some(r=>r['Subscribe Number']==='0000174'), 'has0000176', rows.some(r=>r['Subscribe Number']==='0000176'));
  console.log('first sub', rows[0]['Subscribe Number'], typeof rows[0]['Subscribe Number']);
  const g = parseCsvFile(gPath);
  console.log('Grouping headers', g.headers);
  console.log('Grouping total', g.rows.length);
  console.log('SKU channel', g.rows.filter(r=>r['Grouping / Channel'].includes('SKU')).length);
  console.log('SKUD alias', g.rows.filter(r=>r['Alias'].includes('SKUD')).length);

  // preview duplicates
  const aliasSeen=new Map();
  let dup=0;
  for(const r of rows){
    const n=normalizeAlias(r['Alias']??'');
    if(aliasSeen.has(n)) dup++;
    aliasSeen.set(n,(aliasSeen.get(n)||0)+1);
  }
  console.log('dup normalized alias in file', dup);

  // check DB count
  const before = await prisma.device.count();
  console.log('DB devices before', before);

  // create import log
  const fileName = path.basename(csvPath);
  const importLog = await prisma.importLog.create({ data:{ sourceName: fileName, sourceType:'DEVICES_CSV', fileName, fileHash: hash, status:'PENDING', inserted:0, updated:0, skipped:0, failed:0 }});
  let inserted=0, skipped=0, failed=0;
  for(const raw of rows){
    const aliasRaw = (raw['Alias']??'').trim();
    const sub = (raw['Subscribe Number']??'').trim();
    const sn = (raw['Serial Number (SN)']??'').trim();
    const errs = validateRow(raw);
    if(errs.length){
      failed++;
      await prisma.conflictRecord.create({ data:{ importLogId: importLog.id, fieldName: 'validation', sourceValue: aliasRaw, existingValue: errs.join('; '), sourceName: fileName, normalizedMatch: normalizeAlias(aliasRaw) }});
      continue;
    }
    const dupDb = await prisma.device.findFirst({ where:{ OR:[{ aliasRaw }, { subscribeNumber: sub }, { serialNumber: sn }] }});
    if(dupDb){
      skipped++;
      await prisma.conflictRecord.create({ data:{ importLogId: importLog.id, fieldName: 'exists', sourceValue: aliasRaw, existingValue: 'exists in DB', sourceName: fileName, normalizedMatch: normalizeAlias(aliasRaw) }});
      continue;
    }
    const gsmRaw = (raw['GSM Number']??'').trim();
    const gsmN = (!gsmRaw || gsmRaw==='-' ? null : gsmRaw);
    const imei1Raw=(raw['IMEI 1']??'').trim();
    const imei2Raw=(raw['IMEI 2']??'').trim();
    await prisma.device.create({ data:{
      aliasRaw,
      aliasNormalized: normalizeAlias(aliasRaw),
      location: (raw['Lokasi']??'').trim(),
      radioType: (raw['Tipe Radio POC']??'').trim(),
      serialNumber: sn,
      subscribeNumber: sub,
      gsmNumber: gsmN,
      imei1: imei1Raw && imei1Raw!=='-' ? imei1Raw : null,
      imei2: imei2Raw && imei2Raw!=='-' ? imei2Raw : null,
    }});
    inserted++;
  }
  await prisma.importLog.update({ where:{ id: importLog.id }, data:{ status: failed? 'SUCCESS_WITH_CONFLICTS':'SUCCESS', inserted, skipped, failed }});
  console.log('importLog', importLog.id, 'inserted', inserted, 'skipped', skipped, 'failed', failed);

  const after = await prisma.device.count();
  console.log('DB devices after', after);
  const lampCount = await prisma.device.count({ where:{ aliasRaw: { contains: 'LAMP_' } }});
  console.log('LAMP devices', lampCount);

  // create a LAMPUNG report and snapshot
  const report = await prisma.report.create({ data:{
    region:'REGION I',
    area:'LAMPUNG',
    periodStart: new Date('2026-08-21T00:00:00.000Z'),
    periodEnd: new Date('2026-09-20T00:00:00.000Z'),
    contractNumber: '061200.PK/HK.02/OMM/2024',
    templateVersion: 'MONTHLY REPORT REGION I AREA LAMPUNG September.docx#sha256',
    status:'DRAFT',
  }});
  console.log('report', report.id);
  const devices = await prisma.device.findMany();
  const filtered = devices.filter(d=> d.aliasRaw.includes('LAMP_'));
  console.log('filtered for snapshot', filtered.length);
  const rows2 = filtered.map(d=> ({
    reportId: report.id,
    deviceId: d.id,
    aliasRaw: d.aliasRaw,
    aliasNormalized: d.aliasNormalized,
    serialNumberRaw: d.serialNumber,
    subscribeNumberRaw: d.subscribeNumber,
    gsmNumberRaw: d.gsmNumber,
    imei1Raw: d.imei1,
    imei2Raw: d.imei2,
    locationRaw: d.location,
    radioTypeRaw: d.radioType,
    groupingChannelRaw: null,
  }));
  if(rows2.length) await prisma.reportDevice.createMany({ data: rows2 });
  const snap = await prisma.reportDevice.findMany({ where:{ reportId: report.id }});
  console.log('snapshot count', snap.length);
  // verify no 0000175
  console.log('snapshot has 0000175', snap.some(s=>s.subscribeNumberRaw==='0000175'));
  console.log('snapshot has SKU raw check sample', snap.slice(0,2).map(s=> s.aliasRaw));
  // mutate master and check snapshot unchanged
  const firstDev = devices.find(d=>d.aliasRaw.includes('LAMP_OMM'));
  if(firstDev){
    await prisma.device.update({ where:{ id: firstDev.id }, data:{ aliasRaw: firstDev.aliasRaw + '_CHANGED' }});
    const snapAfter = await prisma.reportDevice.findMany({ where:{ reportId: report.id }});
    const stillOriginal = snapAfter.some(s=> s.aliasRaw.includes('LAMP_OMM') && !s.aliasRaw.includes('_CHANGED'));
    console.log('snapshot isolation after master change', stillOriginal ? 'PASS' : 'FAIL');
    // revert
    await prisma.device.update({ where:{ id: firstDev.id }, data:{ aliasRaw: firstDev.aliasRaw }});
  }
  await prisma.$disconnect();
}
main().catch(e=>{ console.error(e); process.exit(1); });

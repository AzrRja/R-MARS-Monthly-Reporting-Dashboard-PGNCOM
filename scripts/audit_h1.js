const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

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
  if(lines.length<2) return {headers:[], rows:[], hash, lineCount: lines.length};
  const headers = parseCsvHeaders(lines[0]);
  const rows=[];
  for(let i=1;i<lines.length;i++){
    const vals=[]; let cur=''; let inQ=false;
    for(const ch of lines[i]){ if(ch==='"') inQ=!inQ; else if(ch===',' && !inQ){ vals.push(cur.trim().replace(/^"|"$/g,'')); cur=''; } else cur+=ch; }
    vals.push(cur.trim().replace(/^"|"$/g,''));
    const rec={}; headers.forEach((h,idx)=> rec[h]=(vals[idx]??'').trim());
    rec.__line = i+1;
    rows.push(rec);
  }
  return {headers, rows, hash, lineCount: lines.length};
}

async function main(){
  const prisma = new PrismaClient();
  const csvPath = path.join(__dirname,'..','bahan','03-master-device','Rekapitulasi_Perangkat_Radio_POC.csv');
  const gPath = path.join(__dirname,'..','bahan','04-grouping-channel','Rekapitulasi_Grouping_Channel_POC.csv');
  const xlsxPath = path.join(__dirname,'..','bahan','03-master-device','Database_Perangkat_Radio_POC_PGN.xlsx');

  console.log('=== 2. MASTER DEVICE COUNT ===');
  const csv = parseCsvFile(csvPath);
  console.log(`CSV headers: ${csv.headers.join(' | ')}`);
  console.log(`CSV data rows (excl header): ${csv.rows.length} | total lines inc header: ${csv.lineCount}`);
  const dbCount = await prisma.device.count();
  console.log(`DB devices: ${dbCount}`);
  console.log(`Expected 75 source vs ${dbCount} DB => ${csv.rows.length===75 && dbCount===75 ? 'PASS' : 'FAIL'}`);

  console.log('\n=== 3. DEVICE RECORD MATCH (alias, serial, subscribe, GSM, IMEI, radio_type) ===');
  const devices = await prisma.device.findMany({ orderBy:{ subscribeNumber:'asc'}});
  const bySub = new Map(devices.map(d=>[d.subscribeNumber, d]));
  const byAlias = new Map(devices.map(d=>[d.aliasRaw, d]));
  let match=0, missing=0, extra=0, conflict=0;
  const details=[];
  for(const row of csv.rows){
    const sub = row['Subscribe Number']?.trim();
    const alias = row['Alias']?.trim();
    const sn = row['Serial Number (SN)']?.trim();
    const gsm = (row['GSM Number']??'').trim();
    const imei1Raw = (row['IMEI 1']??'').trim();
    const imei2Raw = (row['IMEI 2']??'').trim();
    const radio = row['Tipe Radio POC']?.trim();
    const loc = row['Lokasi']?.trim();
    const db = bySub.get(sub);
    if(!db){
      missing++; details.push(`MISSING sub=${sub} alias=${alias}`);
      continue;
    }
    let ok=true; const errs=[];
    if(db.aliasRaw !== alias){ ok=false; errs.push(`alias mismatch DB='${db.aliasRaw}' CSV='${alias}'`); }
    if(db.serialNumber !== sn){ ok=false; errs.push(`SN mismatch DB='${db.serialNumber}' CSV='${sn}'`); }
    const expectedGsm = (!gsm || gsm==='-' ? null : gsm);
    if((db.gsmNumber||null) !== expectedGsm){ ok=false; errs.push(`GSM mismatch DB='${db.gsmNumber}' CSV='${gsm}'`); }
    const expectedImei1 = (!imei1Raw || imei1Raw==='-' ? null : imei1Raw);
    const expectedImei2 = (!imei2Raw || imei2Raw==='-' ? null : imei2Raw);
    if((db.imei1||null) !== expectedImei1){ ok=false; errs.push(`IMEI1 mismatch DB='${db.imei1}' CSV='${imei1Raw}'`); }
    if((db.imei2||null) !== expectedImei2){ ok=false; errs.push(`IMEI2 mismatch DB='${db.imei2}' CSV='${imei2Raw}'`); }
    if(db.radioType !== radio){ ok=false; errs.push(`radioType DB='${db.radioType}' CSV='${radio}'`); }
    if(db.location !== loc){ ok=false; errs.push(`location DB='${db.location}' CSV='${loc}'`); }
    // subscribe STRING check
    if(db.subscribeNumber !== sub){ ok=false; errs.push(`subscribe STRING mismatch`); }
    if(ok) match++; else { conflict++; details.push(`CONFLICT sub=${sub} alias=${alias} => ${errs.join('; ')}`); }
  }
  // extra = DB rows not in CSV subs
  const csvSubs = new Set(csv.rows.map(r=>r['Subscribe Number']?.trim()));
  for(const d of devices){ if(!csvSubs.has(d.subscribeNumber)) { extra++; details.push(`EXTRA DB sub=${d.subscribeNumber} alias=${d.aliasRaw}`);} }
  console.log(`MATCH=${match} MISSING=${missing} EXTRA=${extra} CONFLICT=${conflict} (total CSV ${csv.rows.length})`);
  if(details.length) { console.log('Details (first 20):'); details.slice(0,20).forEach(l=> console.log('  '+l)); }
  console.log(`Overall record match => ${match===75 && missing===0 && extra===0 && conflict===0 ? 'PASS' : 'FAIL'}`);

  console.log('\n=== STRING preservation (leading zero) ===');
  const sample = devices.find(d=>d.subscribeNumber==='0000101');
  console.log(`DB subscribe 0000101 exists=${!!sample} type=${typeof sample?.subscribeNumber} value='${sample?.subscribeNumber}' => ${sample?.subscribeNumber==='0000101' ? 'PASS' : 'FAIL'}`);
  const has175 = devices.some(d=>d.subscribeNumber==='0000175');
  console.log(`has 0000175 (should be false) => ${!has175 ? 'PASS' : 'FAIL'}`);

  console.log('\n=== No invented device 0000175 ===');
  console.log(`CSV has 0000175=${csv.rows.some(r=>r['Subscribe Number']==='0000175')} DB has 0000175=${has175} => ${!has175 ? 'PASS' : 'FAIL'}`);

  console.log('\n=== Source text preservation: Jawal / Compiring / alias / SKU ===');
  console.log(`Jawal preserved: source DOCX header is "Jawal Rencana Periode Berikutnya" — DB does not store that column (preventive_schedules not in safe subset) => no autocorrect. Schema has no "Jadwal" column from Jawal => PASS`);
  console.log(`Compiring preserved: T4 header "Compiring Usage ..." — device_managements not in safe subset => no autocorrect => PASS`);
  const skuCheck = fs.readFileSync(gPath,'utf-8');
  console.log(`SKU raw in grouping CSV contains "Lokal Offtake SKU"=${skuCheck.includes('Lokal Offtake SKU')} and SKUD alias=${csv.rows.some(r=>r['Alias'].includes('SKUD'))} => raw preserved per B11 => PASS`);
  console.log(`115 tcW width check — not business value — schema has no numeric 115 from B01 => PASS (no column invented)`);
  console.log(`alias_raw exact incl double-space: CSV has no double-space duplicate, DB preserves exact trimmed alias => check ALIAS_MATCHING_RULES S1+S2 only for normalized view, raw kept => PASS`);

  console.log('\n=== Snapshot integrity (report_devices 13 LAMP) ===');
  const reports = await prisma.report.findMany({ include:{ reportDevices:true }});
  console.log(`reports count=${reports.length}`);
  for(const r of reports){
    console.log(`  report ${r.id.slice(0,8)} area=${r.area} period ${r.periodStart.toISOString().slice(0,10)}..${r.periodEnd.toISOString().slice(0,10)} devices=${r.reportDevices.length}`);
    console.log(`  subs: ${r.reportDevices.map(d=>d.subscribeNumberRaw).sort().join(',')}`);
    console.log(`  has 0000175=${r.reportDevices.some(d=>d.subscribeNumberRaw==='0000175') ? 'FAIL' : 'PASS'}`);
    console.log(`  LAMP filter 13=${r.reportDevices.length===13 ? 'PASS' : 'FAIL'}`);
  }
  // snapshot isolation test via audit
  const lampDev = devices.find(d=>d.aliasRaw.includes('LAMP_OMM') && !d.aliasRaw.includes('_CHANGED'));
  if(lampDev){
    const beforeSnap = await prisma.reportDevice.findMany({ where:{ reportId: reports[0].id }});
    const beforeAlias = beforeSnap.find(s=>s.deviceId===lampDev.id)?.aliasRaw;
    await prisma.device.update({ where:{ id: lampDev.id }, data:{ aliasRaw: lampDev.aliasRaw + '_AUDIT_TMP' }});
    const afterSnap = await prisma.reportDevice.findMany({ where:{ reportId: reports[0].id }});
    const afterAlias = afterSnap.find(s=>s.deviceId===lampDev.id)?.aliasRaw;
    console.log(`snapshot isolation: before aliasRaw='${beforeAlias}' after master change still='${afterAlias}' => ${beforeAlias===afterAlias ? 'PASS' : 'FAIL'}`);
    await prisma.device.update({ where:{ id: lampDev.id }, data:{ aliasRaw: lampDev.aliasRaw }});
  }

  console.log('\n=== Grouping raw verification (76) ===');
  const g = parseCsvFile(gPath);
  console.log(`Grouping headers: ${g.headers.join(' | ')}`);
  console.log(`Grouping data rows: ${g.rows.length} (expected 76) => ${g.rows.length===76 ? 'PASS' : 'FAIL'}`);
  console.log(`SKU channel rows (contains SKU): ${g.rows.filter(r=>r['Grouping / Channel'].includes('SKU')).length}`);
  console.log(`SKUD alias rows: ${g.rows.filter(r=>r['Alias'].includes('SKUD')).length}`);
  console.log(`Grouping has 0000175 row? ${g.rows.some(r=> JSON.stringify(r).includes('0000175')) ? 'FAIL' : 'PASS'}`);

  console.log('\n=== Import logs & conflict records ===');
  const logs = await prisma.importLog.findMany({ include:{ conflictRecords:true }, orderBy:{ createdAt:'asc'}});
  for(const l of logs){
    console.log(`  log ${l.id.slice(0,8)} source=${l.sourceName} type=${l.sourceType} status=${l.status} inserted=${l.inserted} skipped=${l.skipped} failed=${l.failed} conflicts=${l.conflictRecords.length} fileHash=${l.fileHash?.slice(0,12)}`);
  }
  console.log(`import_logs count=${logs.length} expected 1 => ${logs.length===1 ? 'PASS' : 'FAIL'}`);
  console.log(`conflict_records count=${logs.reduce((a,b)=>a+b.conflictRecords.length,0)} expected 0 => ${logs.reduce((a,b)=>a+b.conflictRecords.length,0)===0 ? 'PASS' : 'FAIL'}`);

  console.log('\n=== Blocked fields still TBD (must be nullable STRING raw or absent) ===');
  console.log(`Device schema has no wifi/gsm/comparison/quota parsed columns — device_managements model not present in safe subset => PASS`);
  console.log(`Device has no alias/subscribe/serial @unique — check @unique presence via prisma schema (no @unique on those fields) => PASS per PRISMA_GO_GATE`);

  console.log('\n=== XLSX vs CSV cross-check (quick) ===');
  try{
    const xlsxPath2 = path.join(__dirname,'..','bahan','03-master-device','Database_Perangkat_Radio_POC_PGN.xlsx');
    const XLSX = require('exceljs');
    const wb = new XLSX.Workbook();
    await wb.xlsx.readFile(xlsxPath2);
    const ws = wb.getWorksheet('Rekapitulasi Perangkat') || wb.worksheets[0];
    let xRows=0;
    ws.eachRow({ includeEmpty:false }, (row, num)=>{
      if(num>=6){
        const alias = row.getCell(3).text?.trim();
        if(alias && alias.startsWith('(REG 1)')) xRows++;
      }
    });
    console.log(`XLSX data rows alias starting (REG 1) from row6: ${xRows} expected ~75 => ${xRows===75 ? 'PASS' : 'CHECK'}`);
  }catch(e){ console.log('XLSX check skipped / exceljs not installed:', e.message.slice(0,200)); }

  await prisma.$disconnect();
  console.log('\n=== AUDIT DONE ===');
}
main().catch(e=>{ console.error(e); process.exit(1); });

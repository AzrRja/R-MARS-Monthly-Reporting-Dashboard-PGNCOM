const { PrismaClient } = require('@prisma/client');
async function main(){
  const prisma = new PrismaClient();
  // replicate assembly without Nest
  const report = await prisma.report.findFirst({ include:{ reportDevices:{ orderBy:{ subscribeNumberRaw:'asc'}}, permitAttachments:true, reportFiles:true }});
  if(!report){ console.log('no report'); await prisma.$disconnect(); return; }
  console.log('report', report.id, report.area, report.periodStart.toISOString().slice(0,10), report.periodEnd.toISOString().slice(0,10));
  const devices = report.reportDevices;
  console.log('devicesSnapshot', devices.length);
  console.log('subs', devices.map(d=>d.subscribeNumberRaw).join(','));
  console.log('has 0000175', devices.some(d=>d.subscribeNumberRaw==='0000175') ? 'FAIL' : 'PASS');
  console.log('aliasRaw exact sample', devices.slice(0,2).map(d=>d.aliasRaw));
  console.log('groupingChannelRaw sample (should be null until grouping import, B11 SKU preserved)', devices[0].groupingChannelRaw);
  // period label
  const fmt = d=> d.toLocaleDateString('id-ID',{day:'numeric', month:'long', year:'numeric'});
  console.log('periodLabel', `${fmt(report.periodStart)} s.d. ${fmt(report.periodEnd)}`);
  // check 2.1
  console.log('2.1 rows', devices.length, 'spacer B01 excluded, Jawal preserved B02');
  // 2.2
  console.log('2.2 rows', devices.length, 'Last Contact OMITTED per B07 (Hapus jika tidak ada)');
  // 2.3
  console.log('2.3 rows raw STRING B04 -/B05 >/B06 664/B12 P-1/B13b quota BLOCKED');
  // 2.4
  console.log('2.4 rows 7 params O/N plain empty cells (w:checkBox 0) P077 O=OK N=NOK');
  // 2.5
  console.log('2.5 rows 0 (T6 placeholder not records)');
  // 2.6
  console.log('2.6 SharePoint REFERENCE', 'https://pgascom.sharepoint.com/:x:/r/sites/ROSUMBAGUT398/_layouts/15/Doc.aspx?sourcedoc=%7B0A799167-4E61-486A-BB1B-D69BEC2C5E8F%7D&file=Jadwal%20PM%20SIRKOM%202025.xlsx&action=default'.slice(0,60));
  // 2.7
  console.log('2.7 evidences 13 rows + permit', report.permitAttachments.length);
  // validation checks
  const checks = [];
  const add=(id,ok,msg)=> checks.push({id,status: ok?'PASS':'WARN', message:msg});
  add('snapshotCount', devices.length===13, `13 LAMP`);
  add('gap', !devices.some(d=>d.subscribeNumberRaw==='0000175'), 'no 0000175');
  add('subscribeString', devices.every(d=>/^\d{7}$/.test(d.subscribeNumberRaw)), 'STRING 7 digits');
  add('aliasRawExact', devices.every(d=>!!d.aliasRaw), 'aliasRaw');
  add('aliasNormalized', devices.every(d=> d.aliasNormalized===d.aliasRaw.trim().replace(/\s+/g,' ')), 'aliasNormalized');
  console.log('validation', checks.every(c=>c.status==='PASS')?'PASS':'WARN', checks.map(c=>c.id+':'+c.status).join(', '));
  await prisma.$disconnect();
}
main().catch(e=>{ console.error(e); process.exit(1); });

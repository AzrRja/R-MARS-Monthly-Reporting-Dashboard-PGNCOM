const http = require('http');
const BASE = 'http://localhost:3100';
let TOKEN = '';

function req(method, path, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const data = body ? JSON.stringify(body) : null;
    const opts = {
      method, hostname: url.hostname, port: url.port, path: url.pathname + url.search,
      headers: { 'Content-Type': 'application/json', ...(TOKEN ? { Cookie: `rmars_token=${TOKEN}` } : {}), ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}) },
    };
    const r = http.request(opts, (res) => {
      if (res.headers['set-cookie']) { const m = res.headers['set-cookie'][0].match(/rmars_token=([^;]+)/); if (m) TOKEN = m[1]; }
      let buf = ''; res.on('data', d => buf += d);
      res.on('end', () => { try { resolve({ status: res.statusCode, data: JSON.parse(buf) }); } catch { resolve({ status: res.statusCode, data: buf }); } });
    });
    r.on('error', reject); if (data) r.write(data); r.end();
  });
}

(async () => {
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  
  // Get entity type distribution
  const resp = await req('GET', '/audit-logs?take=200');
  const items = resp.data?.items || [];
  const byType = {};
  for (const i of items) {
    byType[i.entityType] = (byType[i.entityType] || 0) + 1;
  }
  console.log('Entity type distribution (first 200):', JSON.stringify(byType));
  
  // Check which reports exist and their areas
  const reportIds = [...new Set(items.filter(i => i.entityType === 'Report').map(i => i.entityId))];
  console.log(`\nUnique Report entity IDs in first 200: ${reportIds.length}`);
  
  // Check a sample of non-Report entities
  const nonReport = items.filter(i => i.entityType !== 'Report').slice(0, 5);
  for (const nr of nonReport) {
    console.log(`  ${nr.entityType}:${nr.entityId} action=${nr.action}`);
  }

  // Now check PIC results more carefully
  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  const picResp = await req('GET', '/audit-logs?take=200');
  const picItems = picResp.data?.items || [];
  const picByType = {};
  for (const i of picItems) {
    picByType[i.entityType] = (picByType[i.entityType] || 0) + 1;
  }
  console.log(`\nPIC Lampung entity types: ${JSON.stringify(picByType)}`);
  console.log(`PIC total reported: ${picResp.data?.total}`);
  
  // Compare IDs
  const adminIds = new Set(items.map(i => i.id));
  const picIds = new Set(picItems.map(i => i.id));
  const onlyAdmin = [...adminIds].filter(id => !picIds.has(id));
  const onlyPic = [...picIds].filter(id => !adminIds.has(id));
  console.log(`\nIDs only in ADMIN: ${onlyAdmin.length}`);
  console.log(`IDs only in PIC: ${onlyPic.length}`);
  console.log(`Shared IDs: ${[...adminIds].filter(id => picIds.has(id)).length}`);
})();

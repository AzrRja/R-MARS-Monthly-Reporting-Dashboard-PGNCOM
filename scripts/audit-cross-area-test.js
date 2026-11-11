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
  
  // Get deep into the audit log to find non-LAMPUNG records
  const deep = await req('GET', '/audit-logs?take=200&skip=800');
  const items = deep.data?.items || [];
  console.log(`Records at skip=800: ${items.length}`);
  
  const reportIds = [...new Set(items.filter(i => i.entityType === 'Report').map(i => i.entityId))];
  console.log(`Unique Report IDs in this window: ${reportIds.length}: ${reportIds.join(', ')}`);
  
  // Check what areas these reports belong to by trying to fetch them
  for (const rid of reportIds.slice(0, 5)) {
    // We can't directly get report area from audit API, but we can check
    // if PIC Lampung can see audit logs for this entity
    console.log(`  Report ${rid}: checking...`);
  }

  // Better approach: use entityType filter to find ImportLog or ConflictRecord entries
  const importLogs = await req('GET', '/audit-logs?take=50&entityType=ImportLog');
  console.log(`\nImportLog audits: ${(importLogs.data?.items||[]).length}, total: ${importLogs.data?.total}`);
  
  const conflicts = await req('GET', '/audit-logs?take=50&entityType=ConflictRecord');
  console.log(`ConflictRecord audits: ${(conflicts.data?.items||[]).length}, total: ${conflicts.data?.total}`);

  // Now test with entityType filter as PIC
  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  const picImports = await req('GET', '/audit-logs?take=50&entityType=ImportLog');
  console.log(`\nPIC Lampung ImportLog audits: ${(picImports.data?.items||[]).length}, total: ${picImports.data?.total}`);
  
  const adminImports = await req('GET', '/audit-logs?take=50&entityType=ImportLog');
  // Need to re-login as admin
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  const adminImports2 = await req('GET', '/audit-logs?take=50&entityType=ImportLog');
  console.log(`ADMIN ImportLog audits: ${(adminImports2.data?.items||[]).length}, total: ${adminImports2.data?.total}`);

  // The real test: find a specific MEDAN report's audit log
  // First find MEDAN reports
  const medanReports = await req('GET', '/reports');
  const allReps = medanReports.data || [];
  const medanRep = allReps.find(r => r.area === 'MEDAN');
  const lampRep = allReps.find(r => r.area === 'LAMPUNG');
  console.log(`\nMEDAN report found: ${medanRep?.id || 'none'}`);
  console.log(`LAMPUNG report found: ${lampRep?.id || 'none'}`);
  
  if (medanRep) {
    // Find audit logs for this MEDAN report
    const medanAudits = await req('GET', `/audit-logs?entityId=${medanRep.id}&take=5`);
    console.log(`MEDAN report audit logs: ${(medanAudits.data?.items||[]).length}`);
    
    if (medanAudits.data?.items?.length > 0) {
      const medanAuditId = medanAudits.data.items[0].id;
      
      // Try accessing as PIC Lampung
      await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
      const crossAccess = await req('GET', `/audit-logs/${medanAuditId}`);
      console.log(`PIC Lampung accessing MEDAN audit ${medanAuditId}: HTTP ${crossAccess.status}`);
      
      // Try accessing as ADMIN
      await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
      const adminAccess = await req('GET', `/audit-logs/${medanAuditId}`);
      console.log(`ADMIN accessing MEDAN audit ${medanAuditId}: HTTP ${adminAccess.status}`);
    }
  }
})();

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

let pass = 0, fail = 0;
function check(label, condition, detail) {
  if (condition) { pass++; console.log(`  [PASS] ${label}${detail ? ': ' + detail : ''}`); }
  else { fail++; console.log(`  [FAIL] ${label}${detail ? ': ' + detail : ''}`); }
}

(async () => {
  // Find the ImportLog audit record (only 1 exists)
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  const importAudits = await req('GET', '/audit-logs?entityType=ImportLog&take=5');
  const importAuditId = importAudits.data?.items?.[0]?.id;
  
  // Find a LAMPUNG report audit record
  const lampRep = (await req('GET', '/reports')).data?.find(r => r.area === 'LAMPUNG');
  const lampAudits = lampRep ? await req('GET', `/audit-logs?entityId=${lampRep.id}&take=1`) : null;
  const lampAuditId = lampAudits?.data?.items?.[0]?.id;

  console.log('=== DEFINITIVE RUNTIME AUTHORIZATION VERIFICATION ===\n');
  console.log(`Test records: ImportLog audit=${importAuditId || 'none'}, LAMPUNG audit=${lampAuditId || 'none'}\n`);

  // ── 1. ADMIN cross-area access ─────────────────────────────────
  console.log('--- ADMIN ---');
  const adminList = await req('GET', '/audit-logs?take=5');
  check('ADMIN list returns records', adminList.status === 200 && adminList.data?.items?.length > 0);
  
  if (importAuditId) {
    const adminDetail = await req('GET', `/audit-logs/${importAuditId}`);
    check('ADMIN retrieves ImportLog audit', adminDetail.status === 200);
  }
  if (lampAuditId) {
    const adminDetail2 = await req('GET', `/audit-logs/${lampAuditId}`);
    check('ADMIN retrieves LAMPUNG audit', adminDetail2.status === 200);
  }

  // ── 2. PIC Lampung authorized access ───────────────────────────
  console.log('\n--- PIC Lampung ---');
  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  
  if (lampAuditId) {
    const ownDetail = await req('GET', `/audit-logs/${lampAuditId}`);
    check('PIC retrieves own-area (LAMPUNG) audit', ownDetail.status === 200);
  }

  // ── 3. PIC Lampung denied ImportLog audit ──────────────────────
  if (importAuditId) {
    const denied = await req('GET', `/audit-logs/${importAuditId}`);
    check('PIC denied ImportLog audit (404)', denied.status === 404, `got ${denied.status}`);
  }

  // ── 4. PIC Lampung list does not include ImportLog audit ───────
  const picAll = await req('GET', '/audit-logs?take=200');
  const picIds = new Set((picAll.data?.items || []).map(i => i.id));
  if (importAuditId) {
    check('ImportLog audit absent from PIC list', !picIds.has(importAuditId));
  }

  // ── 5. PIC Jambi (no areas) ────────────────────────────────────
  console.log('\n--- PIC Jambi (No Areas) ---');
  await req('POST', '/auth/login', { username: 'pic_jambi', password: 'PicJmb@123' });
  const jList = await req('GET', '/audit-logs?take=5');
  check('PIC Jambi empty list', (jList.data?.items?.length || 0) === 0, `got ${jList.data?.items?.length}`);
  check('PIC Jambi total=0', (jList.data?.total ?? -1) === 0, `got ${jList.data?.total}`);
  
  if (lampAuditId) {
    const jDenied = await req('GET', `/audit-logs/${lampAuditId}`);
    check('PIC Jambi denied LAMPUNG detail (404)', jDenied.status === 404, `got ${jDenied.status}`);
  }
  if (importAuditId) {
    const jDenied2 = await req('GET', `/audit-logs/${importAuditId}`);
    check('PIC Jambi denied ImportLog detail (404)', jDenied2.status === 404, `got ${jDenied2.status}`);
  }

  // ── 6. Pagination integrity ────────────────────────────────────
  console.log('\n--- Pagination ---');
  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  const p1 = await req('GET', '/audit-logs?take=5&skip=0');
  const p2 = await req('GET', '/audit-logs?take=5&skip=5');
  check('Page sizes respected', (p1.data?.items?.length || 0) <= 5 && (p2.data?.items?.length || 0) <= 5);
  check('Totals consistent', p1.data?.total === p2.data?.total);
  const overlap = (p1.data?.items||[]).filter(i => (p2.data?.items||[]).some(j => j.id === i.id));
  check('No page overlap', overlap.length === 0);

  console.log(`\n=== RESULT: ${pass} passed, ${fail} failed ===`);
})();

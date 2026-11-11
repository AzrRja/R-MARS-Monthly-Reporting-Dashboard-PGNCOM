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
  // ── 1. ADMIN baseline ──────────────────────────────────────────
  console.log('=== 1. ADMIN Baseline ===');
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  const adminList = await req('GET', '/audit-logs?take=200');
  check('ADMIN list 200', adminList.status === 200);
  const adminTotal = adminList.data?.total ?? 0;
  const adminItems = adminList.data?.items || [];
  check('ADMIN has records', adminItems.length > 0, `${adminItems.length} items, total=${adminTotal}`);

  // Collect all unique entity IDs from ADMIN results
  const adminEntityIds = new Set(adminItems.map(i => i.id));

  // ── 2. PIC Lampung list scoping ────────────────────────────────
  console.log('\n=== 2. PIC Lampung List Scoping ===');
  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  const picList = await req('GET', '/audit-logs?take=200');
  check('PIC list 200', picList.status === 200);
  const picItems = picList.data?.items || [];
  const picTotal = picList.data?.total ?? 0;
  check('PIC total < ADMIN total', picTotal < adminTotal, `PIC:${picTotal} ADMIN:${adminTotal}`);
  check('PIC items <= ADMIN items', picItems.length <= adminItems.length, `PIC:${picItems.length} ADMIN:${adminItems.length}`);

  // Identify records ADMIN can see but PIC cannot
  const picIds = new Set(picItems.map(i => i.id));
  const crossAreaIds = adminItems.filter(i => !picIds.has(i.id)).map(i => i.id);
  check('Some ADMIN records invisible to PIC', crossAreaIds.length > 0, `${crossAreaIds.length} records filtered out`);

  // ── 3. PIC own-area detail access ──────────────────────────────
  console.log('\n=== 3. PIC Own-Area Detail ===');
  const ownRecord = picItems.find(i => i.entityType === 'Report');
  if (ownRecord) {
    const detail = await req('GET', `/audit-logs/${ownRecord.id}`);
    check('PIC retrieves own-area record', detail.status === 200, `id=${ownRecord.id}`);
  } else {
    console.log('  [SKIP] No Report-type record in PIC results');
  }

  // ── 4. PIC cross-area detail denial ────────────────────────────
  console.log('\n=== 4. PIC Cross-Area Denial ===');
  if (crossAreaIds.length > 0) {
    const crossId = crossAreaIds[0];
    const crossDetail = await req('GET', `/audit-logs/${crossId}`);
    check('PIC denied cross-area detail (404)', crossDetail.status === 404, `id=${crossId} got ${crossDetail.status}`);
    
    if (crossAreaIds.length > 1) {
      const crossId2 = crossAreaIds[1];
      const crossDetail2 = await req('GET', `/audit-logs/${crossId2}`);
      check('PIC denied second cross-area detail (404)', crossDetail2.status === 404, `id=${crossId2} got ${crossDetail2.status}`);
    }
  } else {
    console.log('  [SKIP] No cross-area records identified');
  }

  // ── 5. PIC Jambi (no areas) ────────────────────────────────────
  console.log('\n=== 5. PIC Jambi (No Areas) ===');
  await req('POST', '/auth/login', { username: 'pic_jambi', password: 'PicJmb@123' });
  const jList = await req('GET', '/audit-logs?take=10');
  check('PIC Jambi list 200', jList.status === 200);
  check('PIC Jambi empty list', (jList.data?.items?.length || 0) === 0, `got ${jList.data?.items?.length}`);
  check('PIC Jambi total=0', (jList.data?.total ?? -1) === 0, `got ${jList.data?.total}`);

  if (ownRecord) {
    const jDetail = await req('GET', `/audit-logs/${ownRecord.id}`);
    check('PIC Jambi denied detail (404)', jDetail.status === 404, `got ${jDetail.status}`);
  }

  // ── 6. Pagination integrity ────────────────────────────────────
  console.log('\n=== 6. Pagination Integrity ===');
  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  const p1 = await req('GET', '/audit-logs?take=5&skip=0');
  const p2 = await req('GET', '/audit-logs?take=5&skip=5');
  check('Page 1 has <= 5 items', (p1.data?.items?.length || 0) <= 5);
  check('Page 2 has <= 5 items', (p2.data?.items?.length || 0) <= 5);
  
  const p1Ids = new Set((p1.data?.items || []).map(i => i.id));
  const p2Ids = new Set((p2.data?.items || []).map(i => i.id));
  const overlap = [...p1Ids].filter(id => p2Ids.has(id));
  check('No overlap between pages', overlap.length === 0, `overlap: ${overlap.length}`);
  
  check('Total consistent across pages', p1.data?.total === p2.data?.total, `p1:${p1.data?.total} p2:${p2.data?.total}`);
  check('Total does not leak unauthorized count', (p1.data?.total || 0) <= adminTotal, `PIC:${p1.data?.total} ADMIN:${adminTotal}`);

  // ── Summary ────────────────────────────────────────────────────
  console.log(`\n=== RUNTIME VERIFICATION SUMMARY ===`);
  console.log(`  Passed: ${pass}, Failed: ${fail}, Skipped: see above`);
  console.log(fail === 0 ? '  ALL EXECUTED CHECKS PASSED' : '  SOME CHECKS FAILED');
})();

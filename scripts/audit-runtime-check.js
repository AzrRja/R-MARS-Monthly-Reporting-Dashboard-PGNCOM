const http = require('http');
const BASE = 'http://localhost:3100';
let TOKEN = '';

function req(method, path, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const data = body ? JSON.stringify(body) : null;
    const opts = {
      method, hostname: url.hostname, port: url.port,
      path: url.pathname + url.search,
      headers: {
        'Content-Type': 'application/json',
        ...(TOKEN ? { Cookie: `rmars_token=${TOKEN}` } : {}),
        ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
      },
    };
    const r = http.request(opts, (res) => {
      if (res.headers['set-cookie']) {
        const m = res.headers['set-cookie'][0].match(/rmars_token=([^;]+)/);
        if (m) TOKEN = m[1];
      }
      let buf = '';
      res.on('data', d => buf += d);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, data: JSON.parse(buf) }); }
        catch { resolve({ status: res.statusCode, data: buf }); }
      });
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

let pass = 0, fail = 0;
function check(label, condition, detail) {
  if (condition) { pass++; console.log(`  [PASS] ${label}${detail ? ': ' + detail : ''}`); }
  else { fail++; console.log(`  [FAIL] ${label}${detail ? ': ' + detail : ''}`); }
}

(async () => {
  // ── 1. GET /areas ──────────────────────────────────────────────
  console.log('=== 1. GET /areas (as ADMIN) ===');
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  const areasResp = await req('GET', '/areas');
  check('/areas returns HTTP 200', areasResp.status === 200, `got ${areasResp.status}`);
  const areas = Array.isArray(areasResp.data) ? areasResp.data : [];
  check('Exactly 5 active areas', areas.length === 5, `got ${areas.length}`);
  const codes = areas.map(a => a.code).sort();
  check('Codes match expected', JSON.stringify(codes) === JSON.stringify(['BATAM','DUMAI','LAMPUNG','MEDAN','PALEMBANG']), codes.join(','));
  check('JAMBI excluded', !areas.some(a => a.code === 'JAMBI'));
  check('BENGKULU excluded', !areas.some(a => a.code === 'BENGKULU'));

  // ── 2. ADMIN cross-area access ─────────────────────────────────
  console.log('\n=== 2. ADMIN Cross-Area Access ===');
  const adminReports = await req('GET', '/reports');
  const adminReportList = Array.isArray(adminReports.data) ? adminReports.data : [];
  check('ADMIN can list reports', adminReports.status === 200);
  const adminAreas = [...new Set(adminReportList.map(r => r.area))];
  check('ADMIN sees multiple areas', adminAreas.length >= 2, `areas: ${adminAreas.join(',')}`);

  const adminDevices = await req('GET', '/devices?limit=200');
  const adminDevList = Array.isArray(adminDevices.data) ? adminDevices.data : [];
  check('ADMIN can list all devices', adminDevices.status === 200 && adminDevList.length > 0, `${adminDevList.length} devices`);

  // ── 3. PIC Lampung — own area only ─────────────────────────────
  console.log('\n=== 3. PIC Lampung Area Isolation ===');
  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  
  const lampReports = await req('GET', '/reports');
  const lampReportList = Array.isArray(lampReports.data) ? lampReports.data : [];
  check('PIC Lampung lists reports', lampReports.status === 200);
  const lampReportAreas = [...new Set(lampReportList.map(r => r.area))];
  check('PIC Lampung sees only LAMPUNG reports', lampReportAreas.every(a => a === 'LAMPUNG'), `areas: ${lampReportAreas.join(',') || 'none'}`);
  check('PIC Lampung has no JAMBI reports', !lampReportList.some(r => r.area === 'JAMBI'));
  check('PIC Lampung has no BENGKULU reports', !lampReportList.some(r => r.area === 'BENGKULU'));

  const lampDevices = await req('GET', '/devices?limit=200');
  const lampDevList = Array.isArray(lampDevices.data) ? lampDevices.data : [];
  check('PIC Lampung devices scoped', lampDevices.status === 200);
  const lampDevAliases = lampDevList.map(d => d.aliasRaw || '');
  const nonLampDevs = lampDevAliases.filter(a => !a.toUpperCase().includes('LAMP_'));
  check('All visible devices have LAMP_ prefix', nonLampDevs.length === 0, nonLampDevs.length > 0 ? `non-LAMP: ${nonLampDevs.slice(0,3).join(',')}` : '');

  // ── 4. PIC Jambi — no area assignment ───────────────────────────
  console.log('\n=== 4. PIC Jambi (No Area Assignment) ===');
  await req('POST', '/auth/login', { username: 'pic_jambi', password: 'PicJmb@123' });
  check('pic_jambi can authenticate', !!TOKEN);

  const jambiReports = await req('GET', '/reports');
  const jambiReportList = Array.isArray(jambiReports.data) ? jambiReports.data : [];
  check('pic_jambi gets empty report list', jambiReportList.length === 0, `got ${jambiReportList.length}`);

  const jambiDevices = await req('GET', '/devices?limit=200');
  const jambiDevList = Array.isArray(jambiDevices.data) ? jambiDevices.data : [];
  check('pic_jambi gets empty device list', jambiDevList.length === 0, `got ${jambiDevList.length}`);

  // Try to access a known LAMPUNG report (if any exist from admin listing)
  if (adminReportList.length > 0) {
    const targetReport = adminReportList.find(r => r.area === 'LAMPUNG');
    if (targetReport) {
      const crossAccess = await req('GET', `/reports/${targetReport.id}`);
      check('pic_jambi blocked from LAMPUNG report', crossAccess.status === 404 || crossAccess.status === 403, `got ${crossAccess.status}`);
    }
  }

  // ── 5. PIC Bengkulu — no area assignment ────────────────────────
  console.log('\n=== 5. PIC Bengkulu (No Area Assignment) ===');
  await req('POST', '/auth/login', { username: 'pic_bengkulu', password: 'PicBkl@123' });
  check('pic_bengkulu can authenticate', !!TOKEN);

  const bklReports = await req('GET', '/reports');
  const bklReportList = Array.isArray(bklReports.data) ? bklReports.data : [];
  check('pic_bengkulu gets empty report list', bklReportList.length === 0, `got ${bklReportList.length}`);

  const bklDevices = await req('GET', '/devices?limit=200');
  const bklDevList = Array.isArray(bklDevices.data) ? bklDevices.data : [];
  check('pic_bengkulu gets empty device list', bklDevList.length === 0, `got ${bklDevList.length}`);

  // ── 6. Invalid area code rejection ──────────────────────────────
  console.log('\n=== 6. Invalid Area Code Rejection ===');
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  const invalidCreate = await req('POST', '/reports', {
    region: 'REGION I', area: 'JAMBI',
    periodStart: '2099-12-01', periodEnd: '2099-12-31',
  });
  check('Report creation with JAMBI rejected', invalidCreate.status === 400, `got ${invalidCreate.status}`);

  const invalidCreate2 = await req('POST', '/reports', {
    region: 'REGION I', area: 'BENGKULU',
    periodStart: '2099-12-01', periodEnd: '2099-12-31',
  });
  check('Report creation with BENGKULU rejected', invalidCreate2.status === 400, `got ${invalidCreate2.status}`);

  // ── Summary ────────────────────────────────────────────────────
  console.log(`\n=== RUNTIME VERIFICATION SUMMARY ===`);
  console.log(`  Passed: ${pass}, Failed: ${fail}`);
  console.log(fail === 0 ? '  ALL RUNTIME CHECKS PASSED' : '  SOME CHECKS FAILED');
})();

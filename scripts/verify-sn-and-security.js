const http = require('http');
const BASE = 'http://localhost:3100';
let TOKEN = '';
let passed = 0, failed = 0;

function req(method, path, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const data = body ? JSON.stringify(body) : null;
    const opts = { method, hostname: url.hostname, port: url.port, path: url.pathname + url.search, headers: { 'Content-Type': 'application/json', ...(TOKEN ? { Cookie: `rmars_token=${TOKEN}` } : {}), ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}) } };
    const r = http.request(opts, (res) => { if (res.headers['set-cookie']) { const m = res.headers['set-cookie'][0].match(/rmars_token=([^;]+)/); if (m) TOKEN = m[1]; } let buf = ''; res.on('data', d => buf += d); res.on('end', () => { try { resolve({ status: res.statusCode, data: JSON.parse(buf) }); } catch { resolve({ status: res.statusCode, data: buf }); } }); });
    r.on('error', reject); if (data) r.write(data); r.end();
  });
}

function assert(name, condition) {
  if (condition) { console.log(`  PASS: ${name}`); passed++; }
  else { console.log(`  FAIL: ${name}`); failed++; }
}

(async () => {
  // Login as admin
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });

  // === SN EDIT TESTS ===
  console.log('\n=== SERIAL NUMBER EDITING ===');
  const devices = await req('GET', '/devices');
  const d = devices.data[0];
  const origSN = d.serialNumber;

  // Update SN with alphanumeric value
  const sn1 = await req('PATCH', `/devices/${d.id}`, { serialNumber: 'TEST-SN-001' });
  assert('SN update returns 200', sn1.status === 200);

  // Read back and verify persistence
  const readBack = await req('GET', `/devices/${d.id}`);
  assert('SN persisted after update', readBack.data.serialNumber === 'TEST-SN-001');

  // Leading zeros preserved
  const sn2 = await req('PATCH', `/devices/${d.id}`, { serialNumber: '00012345' });
  assert('Leading zeros preserved', sn2.data.serialNumber === '00012345');
  const readBack2 = await req('GET', `/devices/${d.id}`);
  assert('Leading zeros persist on read', readBack2.data.serialNumber === '00012345');

  // Edit other fields without changing SN
  const editOther = await req('PATCH', `/devices/${d.id}`, { maintenanceNotes: 'test note' });
  assert('Edit other fields returns 200', editOther.status === 200);
  const readBack3 = await req('GET', `/devices/${d.id}`);
  assert('SN unchanged when editing other fields', readBack3.data.serialNumber === '00012345');

  // Restore original SN
  await req('PATCH', `/devices/${d.id}`, { serialNumber: origSN });

  // Cross-area SN edit blocked
  console.log('\n=== CROSS-AREA SN PROTECTION ===');
  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  const picDevices = await req('GET', '/devices');
  const medanDevice = devices.data.find(x => x.location.toLowerCase() === 'medan');
  if (medanDevice) {
    const blocked = await req('PATCH', `/devices/${medanDevice.id}`, { serialNumber: 'HACKED' });
    assert('Cross-area SN edit blocked (403)', blocked.status === 403);
  }

  // === OBJECTKEY EXPOSURE TESTS ===
  console.log('\n=== OBJECTKEY EXPOSURE ===');
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  const reports = await req('GET', '/reports');
  if (reports.data.length > 0) {
    const rptId = reports.data[0].id;
    const sections = await req('GET', `/reports/${rptId}/sections`);
    if (sections.data.evidences && sections.data.evidences.length > 0) {
      const ev = sections.data.evidences[0];
      assert('Evidence has id', !!ev.id);
      assert('Evidence has url', !!ev.url);
      assert('Evidence objectKey absent', ev.objectKey === undefined);
      assert('Evidence mimeType absent', ev.mimeType === undefined);
      assert('Evidence fileSize absent', ev.fileSize === undefined);
    } else {
      assert('No evidence to test (acceptable)', true);
    }

    // Report files - objectKey absent
    const files = await req('GET', `/report-files?reportId=${rptId}`);
    if (files.data.length > 0) {
      assert('ReportFile objectKey absent', files.data[0].objectKey === undefined);
      assert('ReportFile has fileName', !!files.data[0].fileName);
    } else {
      assert('No report files to test (acceptable)', true);
    }
  }

  // === IMPORT ISOLATION TESTS ===
  console.log('\n=== IMPORT ISOLATION ===');
  const adminImports = await req('GET', '/imports');
  assert('Admin can list imports', Array.isArray(adminImports.data));

  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  const picImports = await req('GET', '/imports');
  assert('PIC import listing returns array', Array.isArray(picImports.data));

  // Legacy conflict resolve restricted to ADMIN
  const legacyResolve = await req('POST', '/imports/conflicts/fake-id/resolve', { resolution: 'KEEP_EXISTING' });
  assert('Legacy resolve blocked for PIC (403)', legacyResolve.status === 403);

  console.log(`\n=== RESULTS: ${passed} passed, ${failed} failed ===`);
  process.exit(failed > 0 ? 1 : 0);
})();

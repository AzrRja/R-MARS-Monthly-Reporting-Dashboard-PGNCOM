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

(async () => {
  // Test 1: PIC Lampung can create device in Lampung
  console.log('=== Test 1: PIC Lampung create device in Lampung ===');
  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  const r1 = await req('POST', '/devices', {
    aliasRaw: '(REG 1) LAMP_TEST_DEVICE',
    location: 'Lampung',
    radioType: 'PNC460 UL',
    serialNumber: 'TEST001',
    subscribeNumber: '9999901',
  });
  console.log('Create in Lampung:', r1.status, r1.status === 201 ? '✓ PASS' : '✗ FAIL', r1.data?.message || '');
  if (r1.status === 201) {
    // Cleanup
    await req('DELETE', `/devices/${r1.data.id}`);
  }

  // Test 2: PIC Lampung CANNOT create device in Medan
  console.log('\n=== Test 2: PIC Lampung create device in Medan (should fail) ===');
  const r2 = await req('POST', '/devices', {
    aliasRaw: '(REG 1) MDN_TEST_DEVICE',
    location: 'Medan',
    radioType: 'PNC460 UL',
    serialNumber: 'TEST002',
    subscribeNumber: '9999902',
  });
  console.log('Create in Medan:', r2.status, r2.status === 403 ? '✓ PASS (blocked)' : '✗ FAIL', r2.data?.message || '');

  // Test 3: PIC Medan can create device in Medan
  console.log('\n=== Test 3: PIC Medan create device in Medan ===');
  await req('POST', '/auth/login', { username: 'pic_medan', password: 'PicMed@123' });
  const r3 = await req('POST', '/devices', {
    aliasRaw: '(REG 1) MDN_TEST_DEVICE',
    location: 'Medan',
    radioType: 'PNC460 UL',
    serialNumber: 'TEST003',
    subscribeNumber: '9999903',
  });
  console.log('Create in Medan:', r3.status, r3.status === 201 ? '✓ PASS' : '✗ FAIL', r3.data?.message || '');
  if (r3.status === 201) {
    await req('DELETE', `/devices/${r3.data.id}`);
  }

  // Test 4: PIC Medan can only see Medan devices
  console.log('\n=== Test 4: PIC Medan sees only Medan devices ===');
  const r4 = await req('GET', '/devices?limit=200');
  const devs = r4.data || [];
  const allMedan = devs.every(d => d.location?.toLowerCase() === 'medan' || d.aliasRaw?.includes('MDN_'));
  console.log(`Devices visible: ${devs.length}, all Medan: ${allMedan ? '✓ PASS' : '✗ FAIL'}`);

  // Test 5: Admin can create anywhere
  console.log('\n=== Test 5: Admin create device in any area ===');
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  const r5 = await req('POST', '/devices', {
    aliasRaw: '(REG 1) BKL_TEST_DEVICE',
    location: 'Bengkulu',
    radioType: 'PNC460 UL',
    serialNumber: 'TEST005',
    subscribeNumber: '9999905',
  });
  console.log('Admin create in Bengkulu:', r5.status, r5.status === 201 ? '✓ PASS' : '✗ FAIL');
  if (r5.status === 201) {
    await req('DELETE', `/devices/${r5.data.id}`);
  }

  console.log('\n=== All tests completed ===');
})();

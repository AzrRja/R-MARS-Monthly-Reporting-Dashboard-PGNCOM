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
  // 1. Verify /areas returns all 7 areas
  console.log('=== 1. Areas API ===');
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  const areas = await req('GET', '/areas');
  console.log(`Status: ${areas.status}, Count: ${areas.data.length}`);
  areas.data.forEach(a => console.log(`  ${a.code} | ${a.name}`));
  const hasJambi = areas.data.some(a => a.code === 'JAMBI');
  const hasBkl = areas.data.some(a => a.code === 'BENGKULU');
  console.log(`JAMBI present: ${hasJambi}, BENGKULU present: ${hasBkl}`);

  // 2. Verify each PIC can access their area but not another
  console.log('\n=== 2. PIC Authorization Verification ===');
  const tests = [
    { user: 'pic_lampung', pass: 'PicLamp@123', ownArea: 'LAMPUNG', otherArea: 'MEDAN' },
    { user: 'pic_medan', pass: 'PicMed@123', ownArea: 'MEDAN', otherArea: 'LAMPUNG' },
    { user: 'pic_palembang', pass: 'PicPlg@123', ownArea: 'PALEMBANG', otherArea: 'JAMBI' },
    { user: 'pic_jambi', pass: 'PicJmb@123', ownArea: 'JAMBI', otherArea: 'BENGKULU' },
    { user: 'pic_bengkulu', pass: 'PicBkl@123', ownArea: 'BENGKULU', otherArea: 'JAMBI' },
  ];

  for (const t of tests) {
    await req('POST', '/auth/login', { username: t.user, password: t.pass });
    
    // Try creating a report in own area
    const ownReport = await req('POST', '/reports', {
      region: 'REGION I', area: t.ownArea,
      periodStart: '2099-01-01', periodEnd: '2099-01-31',
    });
    const ownOk = ownReport.status === 201 || ownReport.status === 409; // 409 = duplicate period, still proves access
    
    // Try creating a report in another area (should be blocked or filtered)
    const otherReport = await req('POST', '/reports', {
      region: 'REGION I', area: t.otherArea,
      periodStart: '2099-02-01', periodEnd: '2099-02-28',
    });
    const otherBlocked = otherReport.status === 403 || otherReport.status === 400;
    
    // Check device listing is scoped
    const devs = await req('GET', '/devices?limit=200');
    const devList = devs.data || [];
    
    console.log(`  ${t.user}: own(${t.ownArea})=${ownOk ? 'PASS' : 'FAIL(' + ownReport.status + ')'} | other(${t.otherArea})=${otherBlocked ? 'BLOCKED' : 'LEAK(' + otherReport.status + ')'} | devices_visible:${devList.length}`);
    
    // Cleanup test reports if created
    if (ownReport.status === 201 && ownReport.data?.id) {
      await req('DELETE', `/reports/${ownReport.data.id}`);
    }
    if (otherReport.status === 201 && otherReport.data?.id) {
      await req('DELETE', `/reports/${otherReport.data.id}`);
    }
  }

  // 3. Verify PIC JAMBI and BENGKULU specifically
  console.log('\n=== 3. New Area PIC Access ===');
  await req('POST', '/auth/login', { username: 'pic_jambi', password: 'PicJmb@123' });
  const jambiDevs = await req('GET', '/devices?limit=200');
  console.log(`  pic_jambi devices visible: ${(jambiDevs.data || []).length} (expected: 0)`);
  
  await req('POST', '/auth/login', { username: 'pic_bengkulu', password: 'PicBkl@123' });
  const bklDevs = await req('GET', '/devices?limit=200');
  console.log(`  pic_bengkulu devices visible: ${(bklDevs.data || []).length} (expected: 0)`);

  console.log('\n=== All Checks Complete ===');
})();

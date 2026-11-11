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
  // Create test reports as ADMIN for each area so PICs have something to read
  console.log('=== Setup: Create test reports as ADMIN ===');
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  
  const testAreas = ['LAMPUNG', 'MEDAN', 'PALEMBANG', 'JAMBI', 'BENGKULU'];
  const reportIds = {};
  for (const area of testAreas) {
    const r = await req('POST', '/reports', {
      region: 'REGION I', area,
      periodStart: '2099-06-01', periodEnd: '2099-06-30',
    });
    if (r.status === 201) {
      reportIds[area] = r.data.id;
      console.log(`  Created report for ${area}: ${r.data.id}`);
    } else if (r.status === 409) {
      console.log(`  Report for ${area} already exists`);
    } else {
      console.log(`  Failed to create report for ${area}: ${r.status}`);
    }
  }

  // Verify each PIC can READ their own area's report but NOT another area's
  console.log('\n=== PIC Report Read Access ===');
  const tests = [
    { user: 'pic_lampung', pass: 'PicLamp@123', ownArea: 'LAMPUNG', otherArea: 'MEDAN' },
    { user: 'pic_medan', pass: 'PicMed@123', ownArea: 'MEDAN', otherArea: 'LAMPUNG' },
    { user: 'pic_palembang', pass: 'PicPlg@123', ownArea: 'PALEMBANG', otherArea: 'JAMBI' },
    { user: 'pic_jambi', pass: 'PicJmb@123', ownArea: 'JAMBI', otherArea: 'BENGKULU' },
    { user: 'pic_bengkulu', pass: 'PicBkl@123', ownArea: 'BENGKULU', otherArea: 'JAMBI' },
  ];

  for (const t of tests) {
    await req('POST', '/auth/login', { username: t.user, password: t.pass });
    
    // List reports (should only see own area)
    const reports = await req('GET', '/reports');
    const reportList = reports.data || [];
    const ownReports = reportList.filter(r => r.area === t.ownArea);
    const otherReports = reportList.filter(r => r.area === t.otherArea);
    
    // Device listing
    const devs = await req('GET', '/devices?limit=200');
    const devCount = (devs.data || []).length;
    
    const ownOk = ownReports.length > 0;
    const otherBlocked = otherReports.length === 0;
    
    console.log(`  ${t.user}: own(${t.ownArea})_reports=${ownReports.length}${ownOk ? ' ✓' : ' ✗'} | other(${t.otherArea})_reports=${otherReports.length}${otherBlocked ? ' ✓blocked' : ' ✗LEAK'} | devices:${devCount}`);
  }

  // Specific check: pic_jambi and pic_bengkulu with new areas
  console.log('\n=== New Area PIC Detailed Check ===');
  
  await req('POST', '/auth/login', { username: 'pic_jambi', password: 'PicJmb@123' });
  const jambiReports = await req('GET', '/reports');
  const jambiDevs = await req('GET', '/devices?limit=200');
  console.log(`  pic_jambi: reports=${(jambiReports.data||[]).length}, devices=${(jambiDevs.data||[]).length}`);
  console.log(`  pic_jambi report areas: ${(jambiReports.data||[]).map(r=>r.area).join(',') || 'none'}`);
  
  await req('POST', '/auth/login', { username: 'pic_bengkulu', password: 'PicBkl@123' });
  const bklReports = await req('GET', '/reports');
  const bklDevs = await req('GET', '/devices?limit=200');
  console.log(`  pic_bengkulu: reports=${(bklReports.data||[]).length}, devices=${(bklDevs.data||[]).length}`);
  console.log(`  pic_bengkulu report areas: ${(bklReports.data||[]).map(r=>r.area).join(',') || 'none'}`);

  // Cleanup test reports
  console.log('\n=== Cleanup ===');
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  for (const [area, id] of Object.entries(reportIds)) {
    const del = await req('DELETE', `/reports/${id}`);
    console.log(`  Deleted ${area} report: ${del.status}`);
  }

  console.log('\n=== All Verification Complete ===');
})();

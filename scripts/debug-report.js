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
  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  console.log('Token:', TOKEN ? 'SET' : 'NOT SET');
  
  const reportId = 'cmvkblzbw000j7kbcqw3yn1ym';
  
  // Check report
  const report = await req('GET', `/reports/${reportId}`);
  console.log('\n=== Report ===');
  console.log('Status:', report.status);
  console.log('Area:', report.data?.area);
  console.log('Period:', report.data?.periodStart, '-', report.data?.periodEnd);
  
  // Check sections
  const sections = await req('GET', `/reports/${reportId}/sections`);
  console.log('\n=== Sections ===');
  console.log('Status:', sections.status);
  if (sections.data && Array.isArray(sections.data)) {
    console.log('Sections count:', sections.data.length);
    sections.data.forEach(s => {
      console.log(`  ${s.sectionCode}: ${s.entries?.length || 0} entries`);
    });
  } else {
    console.log('Data:', JSON.stringify(sections.data, null, 2).substring(0, 500));
  }
  
  // Check devices in report
  const devices = await req('GET', `/devices?search=LAMP`);
  console.log('\n=== Devices ===');
  console.log('Count:', devices.data?.length);
  
  // Check one section detail
  if (devices.data && devices.data.length > 0) {
    const firstDevice = devices.data[0];
    console.log('\n=== First Device ===');
    console.log('Alias:', firstDevice.aliasRaw);
    console.log('ID:', firstDevice.id);
    
    // Try to get section 2.3 for this device
    const s23 = await req('GET', `/reports/${reportId}/sections/2.3`);
    console.log('\n=== Section 2.3 Data ===');
    console.log('Status:', s23.status);
    if (s23.data && Array.isArray(s23.data)) {
      console.log('Entries:', s23.data.length);
      if (s23.data.length > 0) {
        console.log('First entry:', JSON.stringify(s23.data[0], null, 2));
      }
    } else {
      console.log('Data:', JSON.stringify(s23.data, null, 2).substring(0, 500));
    }
  }
})();

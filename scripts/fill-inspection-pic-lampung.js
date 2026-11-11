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

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

(async () => {
  // Login as PIC Lampung ONLY
  console.log('=== Login as PIC Lampung ===');
  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  console.log('Logged in as PIC Lampung.');

  // Use specific report ID
  const reportId = 'cmvkblzbw000j7kbcqw3yn1ym';
  console.log('Using report:', reportId);

  // Get devices
  const devices = await req('GET', '/devices?search=LAMP');
  console.log('Devices:', devices.data.length);

  // Get existing snapshot from sections endpoint (don't create new snapshot!)
  const sectionsData = await req('GET', `/reports/${reportId}/sections`);
  
  // Extract reportDeviceIds from existing inspections or schedules
  let reportDeviceMap = {};
  if (sectionsData.data.schedules && sectionsData.data.schedules.length > 0) {
    sectionsData.data.schedules.forEach(s => {
      reportDeviceMap[s.reportDeviceId] = true;
    });
  } else if (sectionsData.data.inspections && sectionsData.data.inspections.length > 0) {
    sectionsData.data.inspections.forEach(i => {
      reportDeviceMap[i.reportDeviceId] = true;
    });
  }
  
  const reportDeviceIds = Object.keys(reportDeviceMap);
  console.log('Report Device IDs from existing data:', reportDeviceIds.length);
  
  if (reportDeviceIds.length === 0) {
    console.log('No existing data found! Need to run fill-report-pic-lampung.js first.');
    process.exit(1);
  }

  // Fill Section 2.4 - Inspection with longer delays
  console.log('\n=== Filling Section 2.4 (Inspection) ===');
  const params = ['OS', 'APP', 'CAMERA', 'LCD', 'NETWORK', 'CHARGE', 'MODULATION'];
  let filledCount = 0;
  
  for (const rdId of reportDeviceIds) {
    let deviceComplete = true;
    for (const param of params) {
      await sleep(800); // Longer delay between requests
      
      let result = await req('PATCH', `/reports/${reportId}/sections/2.4/${rdId}`, {
        parameterCode: param,
        status: 'O',
        findingNote: null,
      });
      
      if (result.status === 429) {
        console.log(`  Rate limited on ${rdId} ${param}, waiting 5s...`);
        await sleep(5000);
        result = await req('PATCH', `/reports/${reportId}/sections/2.4/${rdId}`, {
          parameterCode: param,
          status: 'O',
          findingNote: null,
        });
      }
      
      if (result.status !== 200 && result.status !== 201) {
        deviceComplete = false;
        console.log(`  Failed ${rdId} ${param}:`, result.status);
      }
    }
    
    if (deviceComplete) {
      filledCount++;
      console.log(`  ✓ ${rdId}`);
    }
  }
  
  console.log(`\nFilled ${filledCount}/${reportDeviceIds.length} devices completely`);
  console.log('\nReport ID:', reportId);
  console.log('Login at http://localhost:3000 with pic_lampung / PicLamp@123');
})();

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

  const reportId = 'cmvkblzbw000j7kbcqw3yn1ym';
  console.log('Using report:', reportId);

  // Get existing sections to find reportDeviceIds
  const sectionsData = await req('GET', `/reports/${reportId}/sections`);
  
  // Collect all unique reportDeviceIds from any existing data
  const rdIdSet = new Set();
  ['schedules', 'durations', 'managements', 'inspections'].forEach(key => {
    if (sectionsData.data[key]) {
      sectionsData.data[key].forEach(item => rdIdSet.add(item.reportDeviceId));
    }
  });
  
  const reportDeviceIds = [...rdIdSet];
  console.log('Found', reportDeviceIds.length, 'report device IDs');
  
  if (reportDeviceIds.length === 0) {
    console.log('No data found! Report may need initial setup by admin.');
    process.exit(1);
  }

  // Fill Section 2.1 - Preventive Schedule
  console.log('\n=== Filling Section 2.1 (Schedule) ===');
  let s21Count = 0;
  for (const rdId of reportDeviceIds) {
    await sleep(300);
    const result = await req('PATCH', `/reports/${reportId}/sections/2.1/${rdId}`, {
      plannedCurrent: '2026-09-25',
      realizedCurrent: '2026-09-25',
      plannedNext: '2026-10-25',
    });
    if (result.status === 200 || result.status === 201) s21Count++;
  }
  console.log(`  Filled ${s21Count}/${reportDeviceIds.length}`);

  // Fill Section 2.2 - Call Duration
  console.log('\n=== Filling Section 2.2 (Duration) ===');
  let s22Count = 0;
  const minutes = [30, 45, 60, 25, 50, 35, 40, 55, 20, 15, 70, 45, 30];
  for (let i = 0; i < reportDeviceIds.length; i++) {
    await sleep(300);
    const result = await req('PATCH', `/reports/${reportId}/sections/2.2/${reportDeviceIds[i]}`, {
      durationMinutes: minutes[i % minutes.length],
    });
    if (result.status === 200 || result.status === 201) s22Count++;
  }
  console.log(`  Filled ${s22Count}/${reportDeviceIds.length}`);

  // Fill Section 2.3 - Device Management
  console.log('\n=== Filling Section 2.3 (Management) ===');
  let s23Count = 0;
  for (let i = 0; i < reportDeviceIds.length; i++) {
    await sleep(300);
    const batteryVal = String(85 + (i % 15));
    const wifiCur = (1.5 + i * 0.3).toFixed(1);
    const wifiPrev = (1.2 + i * 0.3).toFixed(1);
    const gsmCur = (0.8 + i * 0.2).toFixed(1);
    const gsmPrev = (0.6 + i * 0.2).toFixed(1);
    const result = await req('PATCH', `/reports/${reportId}/sections/2.3/${reportDeviceIds[i]}`, {
      lastCheckedRaw: '2026-10-15',
      batteryLevelRaw: batteryVal,
      wifiCurrentRaw: wifiCur,
      wifiPrevRaw: wifiPrev,
      wifiComparisonRaw: parseFloat(wifiCur) > parseFloat(wifiPrev) ? '>' : '<',
      gsmCurrentRaw: gsmCur,
      gsmPrevRaw: gsmPrev,
      gsmComparisonRaw: parseFloat(gsmCur) > parseFloat(gsmPrev) ? '>' : '<',
      gsm80PctRaw: 'O',
    });
    if (result.status === 200 || result.status === 201) s23Count++;
  }
  console.log(`  Filled ${s23Count}/${reportDeviceIds.length}`);

  // Fill Section 2.4 - Inspection
  console.log('\n=== Filling Section 2.4 (Inspection) ===');
  const params = ['OS', 'APP', 'CAMERA', 'LCD', 'NETWORK', 'CHARGE', 'MODULATION'];
  let s24Complete = 0;
  
  for (const rdId of reportDeviceIds) {
    let allOk = true;
    for (const param of params) {
      await sleep(600);
      let result = await req('PATCH', `/reports/${reportId}/sections/2.4/${rdId}`, {
        parameterCode: param,
        status: 'O',
        findingNote: null,
      });
      
      if (result.status === 429) {
        await sleep(4000);
        result = await req('PATCH', `/reports/${reportId}/sections/2.4/${rdId}`, {
          parameterCode: param,
          status: 'O',
          findingNote: null,
        });
      }
      
      if (result.status !== 200 && result.status !== 201) {
        allOk = false;
      }
    }
    if (allOk) {
      s24Complete++;
      console.log(`  ✓ ${rdId}`);
    }
  }
  console.log(`  Complete: ${s24Complete}/${reportDeviceIds.length}`);

  // Final check
  console.log('\n=== Final Status ===');
  const finalCheck = await req('GET', `/reports/${reportId}/sections`);
  const fd = finalCheck.data;
  console.log('Schedules (2.1):', fd.schedules?.length || 0);
  console.log('Durations (2.2):', fd.durations?.length || 0);
  console.log('Managements (2.3):', fd.managements?.length || 0);
  console.log('Inspections (2.4):', fd.inspections?.length || 0);
  console.log('Schedule Link (2.6):', fd.scheduleLink ? 'SET' : 'EMPTY');
  console.log('Evidences (2.7):', fd.evidences?.length || 0, '(ready for user upload)');
  
  console.log('\nReport ID:', reportId);
  console.log('Login: pic_lampung / PicLamp@123');
})();

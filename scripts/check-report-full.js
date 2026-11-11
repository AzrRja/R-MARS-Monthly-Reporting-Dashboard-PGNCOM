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
  
  const reportId = 'cmvkblzbw000j7kbcqw3yn1ym';
  
  // Get full sections data
  const sections = await req('GET', `/reports/${reportId}/sections`);
  const d = sections.data;
  
  console.log('=== Full Sections Data ===');
  console.log('Schedules:', d.schedules?.length || 0);
  console.log('Durations:', d.durations?.length || 0);
  console.log('Managements:', d.managements?.length || 0);
  console.log('Inspections:', d.inspections?.length || 0);
  console.log('Corrective:', d.corrective?.length || 0);
  console.log('Schedule Link:', d.scheduleLink ? JSON.stringify(d.scheduleLink) : 'null');
  console.log('Evidences:', d.evidences?.length || 0);
  
  // Check unique reportDeviceIds in inspections
  if (d.inspections && d.inspections.length > 0) {
    const uniqueDevices = [...new Set(d.inspections.map(i => i.reportDeviceId))];
    console.log('\nUnique devices in inspections:', uniqueDevices.length);
    
    // Count params per device
    const deviceCounts = {};
    d.inspections.forEach(i => {
      deviceCounts[i.reportDeviceId] = (deviceCounts[i.reportDeviceId] || 0) + 1;
    });
    console.log('\nParams per device:');
    Object.entries(deviceCounts).forEach(([rdId, count]) => {
      console.log(`  ${rdId}: ${count} params`);
    });
  }
})();

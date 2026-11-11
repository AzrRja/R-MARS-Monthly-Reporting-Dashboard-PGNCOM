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
  
  const sections = await req('GET', `/reports/${reportId}/sections`);
  console.log('=== Sections Summary ===');
  const d = sections.data;
  console.log('Schedules (2.1):', d.schedules?.length || 0);
  console.log('Durations (2.2):', d.durations?.length || 0);
  console.log('Managements (2.3):', d.managements?.length || 0);
  console.log('Inspections (2.4):', d.inspections?.length || 0);
  console.log('Corrective (2.5):', d.corrective?.length || 0);
  console.log('Schedule Link (2.6):', d.scheduleLink ? 'SET' : 'EMPTY');
  console.log('Evidences (2.7):', d.evidences?.length || 0);
  
  // Show sample data
  if (d.managements && d.managements.length > 0) {
    console.log('\n=== Sample Management Entry ===');
    console.log(JSON.stringify(d.managements[0], null, 2));
  }
  
  if (d.inspections && d.inspections.length > 0) {
    console.log('\n=== Sample Inspection Entries ===');
    console.log('Count:', d.inspections.length);
    console.log('First 3:', JSON.stringify(d.inspections.slice(0, 3), null, 2));
  }
})();

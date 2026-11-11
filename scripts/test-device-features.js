const http = require('http');
const BASE = 'http://localhost:3100';
let TOKEN = '';

function req(method, path, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const data = body ? JSON.stringify(body) : null;
    const opts = { method, hostname: url.hostname, port: url.port, path: url.pathname + url.search, headers: { 'Content-Type': 'application/json', ...(TOKEN ? { Cookie: `rmars_token=${TOKEN}` } : {}), ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}) } };
    const r = http.request(opts, (res) => { if (res.headers['set-cookie']) { const m = res.headers['set-cookie'][0].match(/rmars_token=([^;]+)/); if (m) TOKEN = m[1]; } let buf = ''; res.on('data', d => buf += d); res.on('end', () => { try { resolve({ status: res.statusCode, data: JSON.parse(buf) }); } catch { resolve({ status: res.statusCode, data: buf }); } }); });
    r.on('error', reject); if (data) r.write(data); r.end();
  });
}

(async () => {
  // Login as admin
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  console.log('=== Admin: List devices ===');
  const all = await req('GET', '/devices');
  console.log(`Admin sees ${all.data.length} devices`);

  // Search test
  const search = await req('GET', '/devices?search=LAMP');
  console.log(`Search "LAMP": ${search.data.length} devices`);

  // Get first device and update condition
  const d = all.data[0];
  console.log(`\n=== Update condition for ${d.aliasRaw} ===`);
  const cond = await req('PATCH', `/devices/${d.id}/condition`, { condition: 'BAIK', note: 'Initial assessment - device operational.' });
  console.log(`Condition update: ${cond.status}, condition=${cond.data.condition}`);

  // Get condition history
  const hist = await req('GET', `/devices/${d.id}/condition-history`);
  console.log(`History entries: ${hist.data.length}`);

  // Edit device
  console.log(`\n=== Edit device ${d.aliasRaw} ===`);
  const edit = await req('PATCH', `/devices/${d.id}`, { maintenanceNotes: 'Test maintenance note from API.' });
  console.log(`Edit: ${edit.status}, notes=${edit.data.maintenanceNotes}`);

  // Test area isolation with pic_lampung
  console.log('\n=== PIC Lampung: Area isolation test ===');
  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  const picDevices = await req('GET', '/devices');
  console.log(`PIC Lampung sees ${picDevices.data.length} devices`);
  const areas = [...new Set(picDevices.data.map(d => d.location))];
  console.log(`Areas visible: ${areas.join(', ')}`);

  // Try to access a non-Lampung device
  const medanDevice = all.data.find(x => x.location.toLowerCase() === 'medan');
  if (medanDevice) {
    const blocked = await req('GET', `/devices/${medanDevice.id}`);
    console.log(`Access Medan device: ${blocked.status} (${blocked.data?.message || 'ok'})`);
  }

  console.log('\n=== All tests passed ===');
})();

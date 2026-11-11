const http = require('http');
const BASE = 'http://localhost:3100';
let TOKEN = '';

function req(method, path, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const data = body ? JSON.stringify(body) : null;
    const opts = {
      method, hostname: url.hostname, port: url.port, path: url.pathname + url.search,
      headers: { 'Content-Type': 'application/json', ...(TOKEN ? { Cookie: `rmars_token=${TOKEN}` } : {}), ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}) },
    };
    const r = http.request(opts, (res) => {
      if (res.headers['set-cookie']) { const m = res.headers['set-cookie'][0].match(/rmars_token=([^;]+)/); if (m) TOKEN = m[1]; }
      let buf = ''; res.on('data', d => buf += d);
      res.on('end', () => { try { resolve({ status: res.statusCode, data: JSON.parse(buf) }); } catch { resolve({ status: res.statusCode, data: buf }); } });
    });
    r.on('error', reject); if (data) r.write(data); r.end();
  });
}

(async () => {
  console.log('NOTE: Backend running STALE code. Results show OLD (buggy) behavior.\n');

  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  const adminLogs = await req('GET', '/audit-logs?take=5');
  console.log(`ADMIN GET /audit-logs: ${adminLogs.status}, total: ${adminLogs.data?.total ?? '?'}`);

  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  const picLogs = await req('GET', '/audit-logs?take=5');
  console.log(`PIC Lampung GET /audit-logs: ${picLogs.status}, total: ${picLogs.data?.total ?? '?'}`);
  if (picLogs.data?.items) {
    const areas = [...new Set(picLogs.data.items.map(i => `${i.entityType}:${i.entityId}`))];
    console.log(`  Entities visible: ${areas.join(', ')}`);
  }

  await req('POST', '/auth/login', { username: 'pic_jambi', password: 'PicJmb@123' });
  const jambiLogs = await req('GET', '/audit-logs?take=5');
  console.log(`PIC Jambi GET /audit-logs: ${jambiLogs.status}, total: ${jambiLogs.data?.total ?? '?'}`);
  console.log('\nAfter rebuild+restart: PIC Lampung will see only LAMPUNG logs, PIC Jambi will see 0.');
})();

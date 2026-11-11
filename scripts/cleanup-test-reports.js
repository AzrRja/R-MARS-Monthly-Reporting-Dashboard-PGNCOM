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
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  const reps = await req('GET', '/reports');
  const list = Array.isArray(reps.data) ? reps.data : [];
  const test = list.filter(r => r.periodStart && r.periodStart.includes('2099'));
  console.log('Test reports to clean:', test.length);
  for (const r of test) {
    const d = await req('DELETE', '/reports/' + r.id);
    console.log(`  Deleted ${r.area} ${r.id}: ${d.status}`);
  }
})();

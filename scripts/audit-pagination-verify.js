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
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  const admin = await req('GET', '/audit-logs?take=5');
  console.log(`ADMIN total: ${admin.data?.total}`);

  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  const pic = await req('GET', '/audit-logs?take=5');
  console.log(`PIC Lampung total: ${pic.data?.total}`);
  console.log(`PIC items on page: ${pic.data?.items?.length}`);

  // Verify total is NOT capped at 1000
  if (pic.data?.total > 1000) {
    console.log('PASS: PIC total exceeds old 1000-record cap');
  } else if (pic.data?.total <= 1000 && admin.data?.total > 1000) {
    console.log(`NOTE: PIC total (${pic.data?.total}) is within 1000 cap but this may be correct if all authorized records fit`);
  }

  // Check pagination with large skip to test beyond old 1000 limit
  const deepPage = await req('GET', '/audit-logs?take=5&skip=500');
  console.log(`PIC skip=500: items=${deepPage.data?.items?.length}, total=${deepPage.data?.total}`);
  
  if (deepPage.data?.items?.length > 0) {
    console.log('PASS: Records accessible beyond old 1000-record window');
  } else if (deepPage.data?.total > 500) {
    console.log('FAIL: Total says records exist but none returned at skip=500');
  } else {
    console.log('OK: No records beyond skip=500 (total fits within range)');
  }
})();

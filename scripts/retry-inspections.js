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
      res.on('data', (d) => (buf += d));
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

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  const REPORT_ID = 'cmvkbn9vw000x7kbci7ttpksf';

  const reportDetail = await req('GET', `/reports/${REPORT_ID}`);
  const devices = reportDetail.data?.reportDevices || [];

  // Devices 9-13 (index 8-12) had rate-limited 2.4 inspections
  const failedDevices = devices.slice(8);
  const params = ['OS', 'APP', 'CAMERA', 'LCD', 'NETWORK', 'CHARGE', 'MODULATION'];

  console.log(`Retrying 2.4 inspections for ${failedDevices.length} devices...`);
  console.log('Waiting 60s for rate limit reset...');
  await sleep(60000);

  for (const rd of failedDevices) {
    console.log(`\n--- ${rd.aliasRaw} ---`);
    for (const p of params) {
      const insp = await req('PATCH', `/reports/${REPORT_ID}/sections/2.4/${rd.id}`, {
        parameterCode: p,
        status: 'O',
        findingNote: 'OK - No issues found.',
      });
      console.log(`  ${p}: ${insp.status}`);
      await sleep(1200);
    }
  }

  console.log('\n=== Retry complete ===');
}

main().catch(console.error);

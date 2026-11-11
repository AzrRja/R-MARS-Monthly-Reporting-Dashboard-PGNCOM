const http = require('http');

const BASE = 'http://localhost:3100';
let TOKEN = '';

function req(method, path, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const data = body ? JSON.stringify(body) : null;
    const opts = {
      method,
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      headers: {
        'Content-Type': 'application/json',
        ...(TOKEN ? { Cookie: `rmars_token=${TOKEN}` } : {}),
        ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
      },
    };
    const r = http.request(opts, (res) => {
      if (res.headers['set-cookie']) {
        const c = res.headers['set-cookie'][0];
        const m = c.match(/rmars_token=([^;]+)/);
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

async function main() {
  console.log('=== 1. Login ===');
  const login = await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  console.log('Login:', login.status, login.data.user?.username);

  console.log('\n=== 2. Create Report ===');
  const report = await req('POST', '/reports', {
    region: 'REGION I',
    area: 'LAMPUNG',
    periodStart: '2026-10-21',
    periodEnd: '2026-11-20',
    contractNumber: '061200.PK/HK.02/OMM/2024',
  });
  console.log('Report:', report.status, report.data?.id);
  const reportId = report.data.id;

  console.log('\n=== 3. Snapshot Devices ===');
  const snap = await req('POST', `/reports/${reportId}/snapshot`);
  console.log('Snapshot:', snap.status, Array.isArray(snap.data) ? `${snap.data.length} devices` : snap.data);

  console.log('\n=== 4. Get Report Devices ===');
  const reportDetail = await req('GET', `/reports/${reportId}`);
  const devices = reportDetail.data?.reportDevices || [];
  console.log('Devices in report:', devices.length);
  if (devices.length === 0) { console.log('No devices to fill. Exiting.'); return; }

  const rd = devices[0];
  const rdId = rd.id;
  console.log(`Using first device: ${rd.aliasRaw} (${rdId})`);

  console.log('\n=== 5. Fill Section 2.1 — Preventive Schedule ===');
  const s21 = await req('PATCH', `/reports/${reportId}/sections/2.1/${rdId}`, {
    plannedCurrent: '2026-09-25',
    realizedCurrent: '2026-09-25',
    description: 'Preventive maintenance check completed as scheduled.',
    plannedNext: '2026-10-25',
  });
  console.log('2.1:', s21.status);

  console.log('\n=== 6. Fill Section 2.2 — Call Duration ===');
  const s22 = await req('PATCH', `/reports/${reportId}/sections/2.2/${rdId}`, {
    duration: '02:30:00',
    note: 'Test call duration entry for reporting period.',
  });
  console.log('2.2:', s22.status);

  console.log('\n=== 7. Fill Section 2.3 — Device Management ===');
  const s23 = await req('PATCH', `/reports/${reportId}/sections/2.3/${rdId}`, {
    lastCheckedRaw: '2026-10-15',
    batteryLevelRaw: '85',
    wifiCurrentRaw: '1200',
    wifiPrevRaw: '1100',
    wifiComparisonRaw: '>',
    gsmCurrentRaw: '3500',
    gsmPrevRaw: '3200',
    gsmComparisonRaw: '>',
    gsm80PctRaw: 'O',
  });
  console.log('2.3:', s23.status);

  console.log('\n=== 8. Fill Section 2.4 — Inspection (all parameters) ===');
  const params = ['OS', 'APP', 'CAMERA', 'LCD', 'NETWORK', 'CHARGE', 'MODULATION'];
  for (const p of params) {
    const insp = await req('PATCH', `/reports/${reportId}/sections/2.4/${rdId}`, {
      parameterCode: p,
      status: 'O',
      findingNote: p === 'NETWORK' ? 'Signal strength nominal.' : 'OK',
    });
    console.log(`  2.4 ${p}:`, insp.status);
  }

  console.log('\n=== 9. Fill Section 2.5 — Corrective Maintenance ===');
  const corr = await req('POST', `/reports/${reportId}/sections/2.5`, {
    reportDeviceId: rdId,
    entryDate: '2026-10-10',
    aliasText: rd.aliasRaw,
    locationText: rd.locationRaw,
    anomaly: 'Battery drain observed during field testing.',
    solution: 'Replaced battery unit with new OEM battery.',
    status: 'CLOSED',
  });
  console.log('2.5:', corr.status);

  console.log('\n=== 10. Fill Section 2.6 — Schedule Link ===');
  const s26 = await req('PATCH', `/reports/${reportId}/sections/2.6`, {
    url: 'https://sharepoint.pgncom.co.id/schedules/lampung-oct2026',
    displayName: 'SharePoint Schedule Lampung Oct 2026',
  });
  console.log('2.6:', s26.status);

  console.log('\n=== DONE ===');
  console.log(`Report ID: ${reportId}`);
  console.log('All sections filled except 2.7 evidence (images).');
  console.log('Upload images via UI or API at your convenience.');
}

main().catch(console.error);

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

async function main() {
  console.log('=== Login ===');
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });

  const REPORT_ID = 'cmvkbn9vw000x7kbci7ttpksf';

  console.log('\n=== Get Report Devices ===');
  const reportDetail = await req('GET', `/reports/${REPORT_ID}`);
  const devices = reportDetail.data?.reportDevices || [];
  console.log(`Found ${devices.length} devices`);

  for (let i = 0; i < devices.length; i++) {
    const rd = devices[i];
    const rdId = rd.id;
    console.log(`\n--- Device ${i + 1}/${devices.length}: ${rd.aliasRaw} (${rdId}) ---`);

    // 2.1 Preventive Schedule
    const s21 = await req('PATCH', `/reports/${REPORT_ID}/sections/2.1/${rdId}`, {
      plannedCurrent: '2026-10-25',
      realizedCurrent: '2026-10-25',
      description: 'Preventive maintenance completed on schedule.',
      plannedNext: '2026-11-25',
    });
    console.log(`  2.1 Schedule: ${s21.status}`);

    // 2.2 Call Duration
    const hours = String(Math.floor(Math.random() * 4) + 1).padStart(2, '0');
    const mins = String(Math.floor(Math.random() * 60)).padStart(2, '0');
    const s22 = await req('PATCH', `/reports/${REPORT_ID}/sections/2.2/${rdId}`, {
      duration: `${hours}:${mins}:00`,
      note: 'Routine operational call test.',
    });
    console.log(`  2.2 Duration: ${s22.status}`);

    // 2.3 Device Management
    const batt = String(Math.floor(Math.random() * 30) + 70);
    const wifiCur = String(Math.floor(Math.random() * 2000) + 500);
    const wifiPrev = String(Math.floor(Math.random() * 2000) + 500);
    const gsmCur = String(Math.floor(Math.random() * 5000) + 1000);
    const gsmPrev = String(Math.floor(Math.random() * 5000) + 1000);
    const s23 = await req('PATCH', `/reports/${REPORT_ID}/sections/2.3/${rdId}`, {
      lastCheckedRaw: '2026-11-15',
      batteryLevelRaw: batt,
      wifiCurrentRaw: wifiCur,
      wifiPrevRaw: wifiPrev,
      wifiComparisonRaw: Number(wifiCur) >= Number(wifiPrev) ? '>' : '<',
      gsmCurrentRaw: gsmCur,
      gsmPrevRaw: gsmPrev,
      gsmComparisonRaw: Number(gsmCur) >= Number(gsmPrev) ? '>' : '<',
      gsm80PctRaw: Number(gsmCur) > Number(gsmPrev) * 0.8 ? 'O' : 'N',
    });
    console.log(`  2.3 Management: ${s23.status}`);

    // 2.4 Inspection (all 7 parameters)
    const params = ['OS', 'APP', 'CAMERA', 'LCD', 'NETWORK', 'CHARGE', 'MODULATION'];
    for (const p of params) {
      const insp = await req('PATCH', `/reports/${REPORT_ID}/sections/2.4/${rdId}`, {
        parameterCode: p,
        status: 'O',
        findingNote: 'OK - No issues found.',
      });
      if (insp.status !== 200 && insp.status !== 201) {
        console.log(`  2.4 ${p}: FAILED ${insp.status} ${JSON.stringify(insp.data)}`);
      }
    }
    console.log(`  2.4 Inspection: all 7 params OK`);
  }

  // 2.5 Corrective Maintenance (one entry per report, not per device)
  console.log('\n=== 2.5 Corrective Maintenance ===');
  const corr = await req('POST', `/reports/${REPORT_ID}/sections/2.5`, {
    reportDeviceId: devices[0].id,
    entryDate: '2026-11-10',
    aliasText: devices[0].aliasRaw,
    locationText: devices[0].locationRaw,
    anomaly: 'Intermittent signal loss observed during field operation.',
    solution: 'Antenna connector reseated and firmware updated to latest version.',
    status: 'CLOSED',
  });
  console.log(`  2.5 Corrective: ${corr.status}`);

  // Add a second corrective entry for variety
  const corr2 = await req('POST', `/reports/${REPORT_ID}/sections/2.5`, {
    reportDeviceId: devices.length > 1 ? devices[1].id : devices[0].id,
    entryDate: '2026-11-12',
    aliasText: devices.length > 1 ? devices[1].aliasRaw : devices[0].aliasRaw,
    locationText: devices.length > 1 ? devices[1].locationRaw : devices[0].locationRaw,
    anomaly: 'Battery swelling detected during routine inspection.',
    solution: 'Battery replaced with OEM replacement unit. Device tested OK.',
    status: 'CLOSED',
  });
  console.log(`  2.5 Corrective #2: ${corr2.status}`);

  // 2.6 Schedule Link
  console.log('\n=== 2.6 Schedule Link ===');
  const s26 = await req('PATCH', `/reports/${REPORT_ID}/sections/2.6`, {
    url: 'https://sharepoint.pgncom.co.id/schedules/lampung-nov2026',
    displayName: 'SharePoint Schedule Lampung Nov 2026',
  });
  console.log(`  2.6 Schedule Link: ${s26.status}`);

  console.log('\n=== DONE ===');
  console.log(`Report ID: ${REPORT_ID}`);
  console.log(`All ${devices.length} devices filled for sections 2.1-2.6.`);
  console.log('Section 2.7 evidence (images) left empty for manual upload.');
}

main().catch(console.error);

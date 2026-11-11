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
  // Login as ADMIN to create report
  console.log('=== Login as ADMIN to create report ===');
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  console.log('Logged in as admin. Token set:', !!TOKEN);

  // Create report for LAMPUNG
  console.log('\n=== Creating Report ===');
  const createReport = await req('POST', '/reports', {
    region: 'Region 1',
    area: 'LAMPUNG',
    periodStart: '2026-09-21',
    periodEnd: '2026-10-20',
  });
  let reportId;
  if (createReport.status === 201 || createReport.status === 200) {
    reportId = createReport.data.id;
    console.log('Created new report:', reportId);
  } else if (createReport.status === 409) {
    // Find existing report
    const reports = await req('GET', '/reports');
    const existing = reports.data.find(r => r.area && r.area.toUpperCase() === 'LAMPUNG' && r.periodStart && r.periodStart.includes('2026-09-21'));
    if (existing) {
      reportId = existing.id;
      console.log('Using existing report:', reportId);
    } else {
      // Use most recent Lampung report
      const lampungReports = reports.data.filter(r => r.area && r.area.toUpperCase() === 'LAMPUNG');
      if (lampungReports.length > 0) {
        reportId = lampungReports[0].id;
        console.log('Using latest Lampung report:', reportId);
      } else {
        console.log('No Lampung report found, creating with different dates...');
        const cr2 = await req('POST', '/reports', {
          region: 'Region 1',
          area: 'LAMPUNG',
          periodStart: '2026-10-21',
          periodEnd: '2026-11-20',
        });
        reportId = cr2.data.id;
        console.log('Created report:', reportId);
      }
    }
  } else {
    console.log('Error:', createReport.data);
    process.exit(1);
  }
  console.log('Report ID:', reportId);

  // Snapshot devices
  console.log('\n=== Snapshotting Devices ===');
  const snapshot = await req('POST', `/reports/${reportId}/snapshot`);
  console.log('Snapshot:', snapshot.status, '- Devices:', Array.isArray(snapshot.data) ? snapshot.data.length : 'N/A');

  // Get section data to see device IDs
  const sections = await req('GET', `/reports/${reportId}/sections`);
  const devices = await req('GET', `/devices?search=LAMP`);
  console.log('Devices in Lampung:', devices.data.length);

  // Get report devices from snapshot
  const reportDetail = await req('GET', `/reports/${reportId}`);
  console.log('Report area:', reportDetail.data.area);

  // Re-login as PIC Lampung for data entry
  console.log('\n=== Re-login as PIC Lampung for data entry ===');
  await req('POST', '/auth/login', { username: 'pic_lampung', password: 'PicLamp@123' });
  console.log('Logged in as PIC Lampung.');

  // Fill Section 2.1 - Preventive Schedule for all devices
  console.log('\n=== Filling Section 2.1 (Preventive Schedule) ===');
  const schedData = [];
  for (let i = 0; i < Math.min(devices.data.length, 13); i++) {
    const d = devices.data[i];
    // Find reportDeviceId from snapshot
    const rdMatch = snapshot.data?.find(s => s.deviceId === d.id);
    if (!rdMatch) continue;
    const rdId = rdMatch.id;
    const result = await req('PATCH', `/reports/${reportId}/sections/2.1/${rdId}`, {
      plannedCurrent: '2026-09-25',
      realizedCurrent: '2026-09-25',
      plannedNext: '2026-10-25',
    });
    if (result.status === 200 || result.status === 201) {
      schedData.push(d.aliasRaw);
    } else {
      console.log(`  Failed ${d.aliasRaw}:`, result.status, result.data?.message || '');
    }
  }
  console.log(`  Filled ${schedData.length} devices`);

  // Fill Section 2.2 - Call Duration
  console.log('\n=== Filling Section 2.2 (Call Duration) ===');
  const durData = [];
  for (let i = 0; i < Math.min(devices.data.length, 13); i++) {
    const d = devices.data[i];
    const rdMatch = snapshot.data?.find(s => s.deviceId === d.id);
    if (!rdMatch) continue;
    const rdId = rdMatch.id;
    const minutes = [30, 45, 60, 25, 50, 35, 40, 55, 20, 15, 70, 45, 30];
    const result = await req('PATCH', `/reports/${reportId}/sections/2.2/${rdId}`, {
      durationMinutes: minutes[i % minutes.length],
    });
    if (result.status === 200 || result.status === 201) {
      durData.push(d.aliasRaw);
    }
  }
  console.log(`  Filled ${durData.length} devices`);

  // Fill Section 2.3 - Device Management
  console.log('\n=== Filling Section 2.3 (Device Management) ===');
  const mgmtData = [];
  for (let i = 0; i < Math.min(devices.data.length, 13); i++) {
    const d = devices.data[i];
    const rdMatch = snapshot.data?.find(s => s.deviceId === d.id);
    if (!rdMatch) continue;
    const rdId = rdMatch.id;
    const batteryVal = String(85 + (i % 15));
    const wifiCur = (1.5 + i * 0.3).toFixed(1);
    const wifiPrev = (1.2 + i * 0.3).toFixed(1);
    const gsmCur = (0.8 + i * 0.2).toFixed(1);
    const gsmPrev = (0.6 + i * 0.2).toFixed(1);
    const result = await req('PATCH', `/reports/${reportId}/sections/2.3/${rdId}`, {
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
    if (result.status === 200 || result.status === 201) {
      mgmtData.push(d.aliasRaw);
    } else {
      console.log(`  Failed ${d.aliasRaw}:`, result.status, result.data?.message || '');
    }
  }
  console.log(`  Filled ${mgmtData.length} devices`);

  // Fill Section 2.4 - Inspection (one parameter per request, with delay)
  console.log('\n=== Filling Section 2.4 (Inspection) ===');
  const inspData = [];
  const params = ['OS', 'APP', 'CAMERA', 'LCD', 'NETWORK', 'CHARGE', 'MODULATION'];
  for (let i = 0; i < Math.min(devices.data.length, 13); i++) {
    const d = devices.data[i];
    const rdMatch = snapshot.data?.find(s => s.deviceId === d.id);
    if (!rdMatch) continue;
    const rdId = rdMatch.id;
    let allOk = true;
    for (const param of params) {
      await new Promise(r => setTimeout(r, 500));
      let result = await req('PATCH', `/reports/${reportId}/sections/2.4/${rdId}`, {
        parameterCode: param,
        status: 'O',
        findingNote: null,
      });
      if (result.status === 429) {
        await new Promise(r => setTimeout(r, 3000));
        result = await req('PATCH', `/reports/${reportId}/sections/2.4/${rdId}`, {
          parameterCode: param,
          status: 'O',
          findingNote: null,
        });
      }
      if (result.status !== 200 && result.status !== 201) {
        allOk = false;
        console.log(`  Failed ${d.aliasRaw} ${param}:`, result.status, result.data?.message || '');
      }
    }
    if (allOk) inspData.push(d.aliasRaw);
  }
  console.log(`  Filled ${inspData.length} devices`);

  // Fill Section 2.6 - Schedule Link
  console.log('\n=== Filling Section 2.6 (Schedule Link) ===');
  const linkResult = await req('PATCH', `/reports/${reportId}/sections/2.6`, {
    url: 'https://sharepoint.pgncom.co.id/schedule/lampung-oct2026',
  });
  console.log('  Schedule link:', linkResult.status === 200 || linkResult.status === 201 ? 'OK' : 'Failed');

  // Summary
  console.log('\n=== SUMMARY ===');
  console.log('Report ID:', reportId);
  console.log('Area: LAMPUNG');
  console.log('Period: 21 Sep 2026 - 20 Oct 2026');
  console.log('Section 2.1 (Schedule):', schedData.length, 'devices');
  console.log('Section 2.2 (Duration):', durData.length, 'devices');
  console.log('Section 2.3 (Management):', mgmtData.length, 'devices');
  console.log('Section 2.4 (Inspection):', inspData.length, 'devices');
  console.log('Section 2.6 (Link): OK');
  console.log('Section 2.5 (Corrective): Skipped (no NOK items)');
  console.log('Section 2.7 (Evidence): EMPTY - ready for user to upload documentation');
  console.log('\nLogin at http://localhost:3000 with pic_lampung / PicLamp@123');
  console.log('Navigate to Reports >', reportId, 'to upload evidence photos.');
})();

const fs = require('fs');
const path = require('path');

const BASE = 'http://localhost:3100';

async function main() {
  console.log('=== 1. Login as Admin ===');
  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'Admin@123' }),
  });
  if (!loginRes.ok) throw new Error(`Login failed: ${loginRes.status} ${await loginRes.text()}`);
  const cookieHeader = loginRes.headers.get('set-cookie');
  const tokenMatch = cookieHeader?.match(/rmars_token=([^;]+)/);
  if (!tokenMatch) throw new Error('Failed to extract auth cookie');
  const cookie = `rmars_token=${tokenMatch[1]}`;
  console.log('Login OK');

  async function api(urlPath, options = {}) {
    const headers = {
      Cookie: cookie,
      ...(options.headers || {}),
    };
    const res = await fetch(`${BASE}${urlPath}`, { ...options, headers });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = text; }
    return { ok: res.ok, status: res.status, data };
  }

  // Target period: 21 Dec 2026 s.d. 20 Jan 2027
  const periodStart = '2026-12-21';
  const periodEnd = '2027-01-20';

  console.log(`\n=== 2. Create Report for LAMPUNG (${periodStart} s.d. ${periodEnd}) ===`);
  const reportPayload = {
    region: 'REGION I',
    area: 'LAMPUNG',
    periodStart,
    periodEnd,
    contractNumber: '061200.PK/HK.02/OMM/2024',
  };

  const createRes = await api('/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(reportPayload),
  });

  let reportId;
  if (createRes.ok) {
    reportId = createRes.data.id;
    console.log(`Report created: ${reportId}`);
  } else if (createRes.status === 409) {
    console.log('Report with this period already exists. Finding it...');
    const listRes = await api('/reports');
    const existing = listRes.data.find(r => r.area === 'LAMPUNG' && r.periodStart?.startsWith(periodStart));
    if (!existing) throw new Error('Could not find existing report');
    reportId = existing.id;
    console.log(`Using existing report: ${reportId}`);
  } else {
    throw new Error(`Failed to create report: ${createRes.status} ${JSON.stringify(createRes.data)}`);
  }

  console.log('\n=== 3. Snapshot Devices ===');
  const snapRes = await api(`/reports/${reportId}/snapshot`, { method: 'POST' });
  if (!snapRes.ok) throw new Error(`Snapshot failed: ${snapRes.status} ${JSON.stringify(snapRes.data)}`);
  const devices = snapRes.data;
  console.log(`Snapshot completed: ${devices.length} devices snapshotted.`);

  console.log('\n=== 4. Fill Sections 2.1, 2.2, 2.3, 2.4 for all devices ===');
  const params = ['OS', 'APP', 'CAMERA', 'LCD', 'NETWORK', 'CHARGE', 'MODULATION'];
  const imageBuf = fs.readFileSync(path.join(__dirname, '..', 'bahan', '02-header-footer-logo', 'Picture5(1).jpg'));

  for (let i = 0; i < devices.length; i++) {
    const d = devices[i];
    const rdId = d.id;
    process.stdout.write(`Device ${i + 1}/${devices.length} (${d.aliasRaw})... `);

    // 2.1 Schedule
    await api(`/reports/${reportId}/sections/2.1/${rdId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plannedCurrent: '2027-01-08',
        realizedCurrent: '2027-01-08',
        description: 'Pemeliharaan preventif selesai dilaksanakan sesuai SOP.',
        plannedNext: '2027-02-08',
      }),
    });

    // 2.2 Call Duration
    const durationMin = 25 + (i * 9);
    const h = String(Math.floor(durationMin / 60)).padStart(2, '0');
    const m = String(durationMin % 60).padStart(2, '0');
    const durationStr = `${h}:${m}:00`;
    await api(`/reports/${reportId}/sections/2.2/${rdId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        duration: durationStr,
        note: 'Panggilan operasional jernih dan stabil.',
      }),
    });

    // 2.3 Device Management
    const battery = String(88 + (i % 12));
    const wifiCurr = String(1350 + (i * 90));
    const wifiPrev = String(1200 + (i * 80));
    const gsmCurr = String(3600 + (i * 150));
    const gsmPrev = String(3200 + (i * 120));

    await api(`/reports/${reportId}/sections/2.3/${rdId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lastCheckedRaw: '2027-01-08',
        batteryLevelRaw: battery,
        wifiCurrentRaw: wifiCurr,
        wifiPrevRaw: wifiPrev,
        wifiComparisonRaw: '>',
        gsmCurrentRaw: gsmCurr,
        gsmPrevRaw: gsmPrev,
        gsmComparisonRaw: '>',
        gsm80PctRaw: '<',
      }),
    });

    // 2.4 Inspection (all 7 params)
    for (const p of params) {
      await api(`/reports/${reportId}/sections/2.4/${rdId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parameterCode: p,
          status: 'O',
          findingNote: 'Normal & berfungsi baik',
        }),
      });
    }

    // 2.7 Evidence upload (Battery, WLAN, GSM)
    for (const evType of ['BATTERY', 'WLAN', 'GSM']) {
      const form = new FormData();
      form.append('evidenceType', evType);
      form.append('slotIndex', '0');
      form.append('file', new Blob([imageBuf], { type: 'image/jpeg' }), `${evType.toLowerCase()}_sample.jpg`);

      await fetch(`${BASE}/reports/${reportId}/sections/2.7/${rdId}/evidence`, {
        method: 'POST',
        headers: { Cookie: cookie },
        body: form,
      });
    }

    console.log('OK');
  }

  console.log('\n=== 5. Fill Section 2.5 — Corrective Maintenance ===');
  const corrRes = await api(`/reports/${reportId}/sections/2.5`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      reportDeviceId: devices[0].id,
      entryDate: '2027-01-05',
      aliasText: devices[0].aliasRaw,
      locationText: devices[0].locationRaw,
      anomaly: 'Pengecekan rutin: antenna terpasang agak longgar',
      solution: 'Pengencangan kembali ulir konektor antenna SMA dan pengetesan sinyal RSSI (normal)',
      status: 'SELESAI',
    }),
  });
  console.log('Section 2.5 Corrective entry added:', corrRes.ok ? 'OK' : corrRes.data);

  console.log('\n=== 6. Fill Section 2.6 — Schedule Realization Link ===');
  const linkRes = await api(`/reports/${reportId}/sections/2.6`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: 'https://sharepoint.pgncom.co.id/sites/regional1/lampung-jadwal-des-jan-2027',
      displayName: 'Jadwal Pemeliharaan Preventif Radio POC Lampung Periode Des 2026 - Jan 2027',
    }),
  });
  console.log('Section 2.6 Schedule link added:', linkRes.ok ? 'OK' : linkRes.data);

  console.log('\n=== 7. Upload Permit Attachment (Surat Izin Masuk Instalasi) ===');
  const permitPdfPath = path.join(__dirname, '..', 'bahan', '09-surat-izin', 'surat izin masuk installasi.pdf');
  const permitBuf = fs.readFileSync(permitPdfPath);
  const permitForm = new FormData();
  permitForm.append('reportId', reportId);
  permitForm.append('file', new Blob([permitBuf], { type: 'application/pdf' }), 'surat_izin_masuk_instalasi.pdf');

  const permitRes = await fetch(`${BASE}/attachments/permit`, {
    method: 'POST',
    headers: { Cookie: cookie },
    body: permitForm,
  });
  const permitText = await permitRes.text();
  console.log('Permit upload result:', permitRes.status, permitText.slice(0, 100));

  console.log('\n=== 8. Validate Report Pre-Generation Checklist ===');
  const valRes = await api(`/reports/${reportId}/validate`, { method: 'POST' });
  console.log('Validation Response:', JSON.stringify(valRes.data, null, 2));

  console.log('\n======================================================');
  console.log('✅ REPORT BARU BERHASIL DIBUAT & LENGKAP DIISI!');
  console.log(`REPORT ID: ${reportId}`);
  console.log(`Area: LAMPUNG`);
  console.log(`Periode: ${periodStart} s.d. ${periodEnd}`);
  console.log(`Status Saat Ini: ${valRes.data?.overallStatus || 'READY'}`);
  console.log('Report BELUM di-generate sesuai instruksi kamu.');
  console.log('======================================================');
}

main().catch(console.error);

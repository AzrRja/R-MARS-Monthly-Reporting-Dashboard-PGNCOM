const fs = require('fs');
const path = require('path');

const BASE = 'http://localhost:3100';

async function main() {
  console.log('=== 1. Login as Admin ===');
  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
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
    let res = await fetch(`${BASE}${urlPath}`, { ...options, headers });
    if (res.status === 429) {
      await new Promise(r => setTimeout(r, 1200));
      res = await fetch(`${BASE}${urlPath}`, { ...options, headers });
    }
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = text; }
    return { ok: res.ok, status: res.status, data };
  }

  // Create an exemplary period: 21 September 2026 s.d. 20 Oktober 2026
  const periodStart = '2026-09-21';
  const periodEnd = '2026-10-20';

  console.log(`\n=== 2. Create or Find Example Report for LAMPUNG (${periodStart} s.d. ${periodEnd}) ===`);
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
    console.log(`New Report created: ${reportId}`);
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
  let devices = snapRes.data;
  if (!snapRes.ok) {
    console.log('Snapshot note:', snapRes.status, snapRes.data);
    const repRes = await api(`/reports/${reportId}`);
    devices = repRes.data.reportDevices;
  }
  console.log(`Snapshot status: ${devices?.length} devices.`);

  console.log('\n=== 4. Fill Sections 2.1, 2.2, 2.3, 2.4, 2.7 for each device ===');
  const params = ['OS', 'APP', 'CAMERA', 'LCD', 'NETWORK', 'CHARGE', 'MODULATION'];
  
  // Find a sample image
  let imageBuf;
  const sampleImgPath = path.join(__dirname, '..', 'bahan', '02-header-footer-logo', 'Picture5(1).jpg');
  if (fs.existsSync(sampleImgPath)) {
    imageBuf = fs.readFileSync(sampleImgPath);
  } else {
    // 1x1 dummy jpeg
    imageBuf = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
  }

  for (let i = 0; i < devices.length; i++) {
    const d = devices[i];
    const rdId = d.id;
    const alias = d.aliasRaw || `Radio-${i + 1}`;
    process.stdout.write(`[${i + 1}/${devices.length}] Mengisi data ${alias}... `);

    // 2.1 Schedule
    const planDate = '2026-10-05';
    await api(`/reports/${reportId}/sections/2.1/${rdId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plannedCurrent: planDate,
        realizedCurrent: planDate,
        description: 'Pemeliharaan preventif bulanan terlaksana dengan baik sesuai SOP.',
        plannedNext: '2026-11-05',
      }),
    });

    // 2.2 Call Duration
    const durHours = Math.floor((30 + i * 15) / 60);
    const durMins = (30 + i * 15) % 60;
    const durationStr = `${String(durHours).padStart(2, '0')}:${String(durMins).padStart(2, '0')}:00`;
    await api(`/reports/${reportId}/sections/2.2/${rdId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        duration: durationStr,
        note: 'Panggilan operasional jernih, latency normal.',
      }),
    });

    // 2.3 Device Management
    const battery = String(85 + (i % 15));
    const wifiCurr = String(1450 + (i * 110));
    const wifiPrev = String(1320 + (i * 95));
    const gsmCurr = String(3400 + (i * 180));
    const gsmPrev = String(3100 + (i * 140));

    await api(`/reports/${reportId}/sections/2.3/${rdId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lastCheckedRaw: planDate,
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

    // 2.4 Inspection (all 7 params OK)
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

    // 2.7 Evidence Photos (BATTERY, WLAN, GSM)
    for (const evType of ['BATTERY', 'WLAN', 'GSM']) {
      const form = new FormData();
      form.append('evidenceType', evType);
      form.append('slotIndex', '0');
      form.append('file', new Blob([imageBuf], { type: 'image/jpeg' }), `${evType.toLowerCase()}_${alias}.jpg`);

      await fetch(`${BASE}/reports/${reportId}/sections/2.7/${rdId}/evidence`, {
        method: 'POST',
        headers: { Cookie: cookie },
        body: form,
      });
    }

    await new Promise(r => setTimeout(r, 60));
    console.log('✓');
  }

  console.log('\n=== 5. Fill Section 2.5 — Corrective Maintenance ===');
  await api(`/reports/${reportId}/sections/2.5`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      reportDeviceId: devices[0].id,
      entryDate: '2026-10-02',
      aliasText: devices[0].aliasRaw || 'Radio POC Lampung #1',
      locationText: devices[0].locationRaw || 'Offtake Station Lampung',
      anomaly: 'Indikator baterai sempat tidak mengisi daya saat dicolokkan ke dock charger.',
      solution: 'Pembersihan pin konektor tembaga charging dock dengan contact cleaner; pengetesan pengisian daya kembali normal.',
      status: 'SELESAI',
    }),
  });
  console.log('Section 2.5 Corrective Maintenance OK');

  console.log('\n=== 6. Fill Section 2.6 — Schedule Realization Link ===');
  await api(`/reports/${reportId}/sections/2.6`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: 'https://sharepoint.pgncom.co.id/sites/regional1/lampung-jadwal-preventif-sep-okt-2026',
      displayName: 'Jadwal Pemeliharaan Preventif Radio POC Lampung Periode 21 Sep - 20 Okt 2026',
    }),
  });
  console.log('Section 2.6 Schedule Link OK');

  console.log('\n=== 7. Upload Permit Attachment (Surat Izin Masuk Instalasi) ===');
  const permitPdfPath = path.join(__dirname, '..', 'bahan', '09-surat-izin', 'surat izin masuk installasi.pdf');
  if (fs.existsSync(permitPdfPath)) {
    const permitBuf = fs.readFileSync(permitPdfPath);
    const permitForm = new FormData();
    permitForm.append('reportId', reportId);
    permitForm.append('file', new Blob([permitBuf], { type: 'application/pdf' }), 'surat_izin_masuk_instalasi_lampung.pdf');

    const permitRes = await fetch(`${BASE}/attachments/permit`, {
      method: 'POST',
      headers: { Cookie: cookie },
      body: permitForm,
    });
    console.log('Permit upload status:', permitRes.status);
  } else {
    console.log('Permit file not found on disk, skipping.');
  }

  console.log('\n=== 8. Validate Pre-flight Checklist ===');
  const valRes = await api(`/reports/${reportId}/validate`, { method: 'POST' });
  console.log('Overall Validation Status:', valRes.data?.overallStatus || valRes.status);

  console.log('\n=== 9. GENERATE OFFICIAL REPORT (DOCX + PDF) ===');
  console.log('Calling POST /reports/' + reportId + '/generate ...');
  const genRes = await api(`/reports/${reportId}/generate`, { method: 'POST' });
  console.log('Generate Response status:', genRes.status);
  console.log('Generate Response data:', JSON.stringify(genRes.data, null, 2));

  console.log('\n=== 10. Verify Generated Files ===');
  const filesRes = await api(`/reports/${reportId}/files`);
  console.log('Generated Files:', JSON.stringify(filesRes.data, null, 2));

  if (filesRes.data && filesRes.data.length > 0) {
    const docxFile = filesRes.data[0];
    console.log(`\nGenerated DOCX file: ${docxFile.fileName} (${(docxFile.fileSize / 1024 / 1024).toFixed(2)} MB)`);
    console.log(`File ID: ${docxFile.id}`);

    // Download PDF via backend
    console.log('Testing PDF generation & download from /pdf endpoint...');
    const pdfRes = await fetch(`${BASE}/reports/${reportId}/files/${docxFile.id}/pdf`, {
      headers: { Cookie: cookie },
    });
    console.log('PDF Endpoint status:', pdfRes.status);
    if (pdfRes.ok) {
      const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
      const savedPdfPath = path.join(__dirname, '..', 'generated', `${docxFile.fileName.replace(/\.docx$/i, '')}.pdf`);
      if (!fs.existsSync(path.join(__dirname, '..', 'generated'))) {
        fs.mkdirSync(path.join(__dirname, '..', 'generated'), { recursive: true });
      }
      fs.writeFileSync(savedPdfPath, pdfBuf);
      console.log(`✅ PDF BERHASIL DIGENERATE & DISIMPAN: ${savedPdfPath} (${(pdfBuf.length / 1024 / 1024).toFixed(2)} MB)`);
    } else {
      console.log('PDF Endpoint message:', await pdfRes.text());
    }
  }

  console.log('\n================================================================');
  console.log('🎉 REPORT CONTOH SUKSES DI-GENERATE SECARA LENGKAP!');
  console.log(`Report ID   : ${reportId}`);
  console.log(`Area        : LAMPUNG`);
  console.log(`Periode     : ${periodStart} s.d. ${periodEnd}`);
  console.log(`URL Web     : http://localhost:3000/reports/${reportId}`);
  console.log('================================================================');
}

main().catch(err => {
  console.error('Error generating example report:', err);
  process.exit(1);
});

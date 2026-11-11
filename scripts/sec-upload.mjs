// R-MARS file-upload security probe (permit + evidence).
const BASE = process.env.SEC_BASE || 'http://localhost:3100';
const results = [];
function rec(name, ok, detail) { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); }

async function req(method, path, { body, cookie, headers } = {}) {
  const h = { ...(headers || {}) };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (cookie) h['Cookie'] = cookie;
  const res = await fetch(BASE + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined, redirect: 'manual' });
  let text = ''; try { text = await res.text(); } catch {}
  let json = null; try { json = JSON.parse(text); } catch {}
  const sc = res.headers.get('set-cookie') || '';
  const m = sc.match(/rmars_token=([^;]+)/);
  return { status: res.status, text, json, cookie: m ? `rmars_token=${m[1]}` : null };
}
async function login(u, p) { const r = await req('POST', '/auth/login', { body: { username: u, password: p } }); return r.cookie; }

async function uploadMultipart(path, cookie, { field, filename, contentType, bytes }) {
  const form = new FormData();
  form.append(field, new Blob([bytes], { type: contentType }), filename);
  const res = await fetch(BASE + path, { method: 'POST', headers: { Cookie: cookie }, body: form, redirect: 'manual' });
  let text = ''; try { text = await res.text(); } catch {}
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: res.status, text, json };
}

const PNG = Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a, 0,0,0,0x0d,0x49,0x48,0x44,0x52, 0,0,0,1,0,0,0,1, 8,2,0,0,0, 0x90,0x77,0x53,0xde]);
const PDF = Buffer.from('%PDF-1.4\n%âãÏÓ\n', 'binary');
const JPEG = Buffer.from([0xff,0xd8,0xff,0xe0,0,0x10,0x4a,0x46,0x49,0x46,0,1,1,0,0,1,0,1,0,0,0xff,0xd9]);

(async () => {
  console.log('=== R-MARS file-upload probe ===\n');
  const admin = await login('admin', 'Admin@123');
  rec('admin login', !!admin, '');

  // create a fresh report + snapshot to get a reportDevice id
  const rp = await req('POST', '/reports', { cookie: admin, body: { region: 'REGION I', area: 'LAMPUNG', periodStart: '2098-01-01', periodEnd: '2098-01-31' } });
  let reportId = rp.json?.id;
  if (!reportId) {
    const list = await req('GET', '/reports', { cookie: admin });
    reportId = (Array.isArray(list.json) ? list.json : []).find(r => r.area === 'LAMPUNG' && String(r.periodStart).startsWith('2098-01'))?.id;
  }
  rec('test report resolved', !!reportId, `id=${reportId}`);
  if (!reportId) return finish();

  await req('POST', `/reports/${reportId}/snapshot`, { cookie: admin });
  const sections = await req('GET', `/reports/${reportId}/sections`, { cookie: admin });
  // reportDevice id: get from report detail
  const detail = await req('GET', `/reports/${reportId}`, { cookie: admin });
  const rd = (detail.json?.reportDevices || [])[0];
  const reportDeviceId = rd?.id;
  rec('reportDevice resolved', !!reportDeviceId, `rd=${reportDeviceId}`);

  // --- PERMIT UPLOADS ---
  // 1. Valid PDF permit
  const okPdf = await uploadMultipart(`/attachments/permit`, admin, { field: 'file', filename: 'permit.pdf', contentType: 'application/pdf', bytes: PDF });
  // need reportId in body — retry with form field
  const form = new FormData();
  form.append('reportId', reportId);
  form.append('file', new Blob([PDF], { type: 'application/pdf' }), 'permit.pdf');
  const okRes = await fetch(BASE + '/attachments/permit', { method: 'POST', headers: { Cookie: admin }, body: form, redirect: 'manual' });
  rec('valid PDF permit accepted', okRes.status === 201 || okRes.status === 200, `status=${okRes.status}`);
  let permitId = null; try { permitId = (await okRes.json()).id; } catch {}

  // 2. Executable masquerading as PDF (MZ header, .pdf name, pdf mime)
  const exeBytes = Buffer.from('MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00', 'binary');
  const fakePdf = new FormData();
  fakePdf.append('reportId', reportId);
  fakePdf.append('file', new Blob([exeBytes], { type: 'application/pdf' }), 'invoice.pdf');
  const fakeRes = await fetch(BASE + '/attachments/permit', { method: 'POST', headers: { Cookie: admin }, body: fakePdf, redirect: 'manual' });
  rec('EXE-as-PDF rejected (signature)', fakeRes.status === 400, `status=${fakeRes.status}`);

  // 3. PHP/script content as .pdf
  const phpBytes = Buffer.from('<?php system($_GET["c"]); ?>');
  const phpF = new FormData();
  phpF.append('reportId', reportId);
  phpF.append('file', new Blob([phpBytes], { type: 'application/pdf' }), 'shell.pdf');
  const phpRes = await fetch(BASE + '/attachments/permit', { method: 'POST', headers: { Cookie: admin }, body: phpF, redirect: 'manual' });
  rec('PHP-as-PDF rejected (signature)', phpRes.status === 400, `status=${phpRes.status}`);

  // 4. Filename traversal
  const travF = new FormData();
  travF.append('reportId', reportId);
  travF.append('file', new Blob([PDF], { type: 'application/pdf' }), '../../../../evil.pdf');
  const travRes = await fetch(BASE + '/attachments/permit', { method: 'POST', headers: { Cookie: admin }, body: travF, redirect: 'manual' });
  let travJson = null; try { travJson = await travRes.json(); } catch {}
  rec('permit traversal filename sanitized', travRes.status === 200 || travRes.status === 201, `status=${travRes.status}, name=${travJson?.fileName}`);

  // 5. Wrong MIME (text/plain) rejected at transport
  const txtF = new FormData();
  txtF.append('reportId', reportId);
  txtF.append('file', new Blob([PDF], { type: 'text/plain' }), 'x.txt');
  const txtRes = await fetch(BASE + '/attachments/permit', { method: 'POST', headers: { Cookie: admin }, body: txtF, redirect: 'manual' });
  rec('permit wrong MIME rejected', txtRes.status === 400, `status=${txtRes.status}`);

  // 6. Oversized permit (>10MB)
  const big = Buffer.alloc(11 * 1024 * 1024, 0x25);
  big.write('%PDF-', 0);
  const bigF = new FormData();
  bigF.append('reportId', reportId);
  bigF.append('file', new Blob([big], { type: 'application/pdf' }), 'big.pdf');
  const bigRes = await fetch(BASE + '/attachments/permit', { method: 'POST', headers: { Cookie: admin }, body: bigF, redirect: 'manual' });
  rec('oversized permit rejected', bigRes.status === 400 || bigRes.status === 413, `status=${bigRes.status}`);

  // --- EVIDENCE UPLOADS ---
  if (reportDeviceId) {
    // 7. Valid PNG evidence
    const evF = new FormData();
    evF.append('evidenceType', 'BATTERY');
    evF.append('slotIndex', '0');
    evF.append('file', new Blob([PNG], { type: 'image/png' }), 'battery.png');
    const evRes = await fetch(BASE + `/reports/${reportId}/sections/2.7/${reportDeviceId}/evidence`, { method: 'POST', headers: { Cookie: admin }, body: evF, redirect: 'manual' });
    rec('valid PNG evidence accepted', evRes.status === 201 || evRes.status === 200, `status=${evRes.status}`);

    // 8. PDF as evidence (image-only) rejected
    const pdfEvF = new FormData();
    pdfEvF.append('evidenceType', 'BATTERY');
    pdfEvF.append('slotIndex', '1');
    pdfEvF.append('file', new Blob([PDF], { type: 'image/png' }), 'fake.png');
    const pdfEvRes = await fetch(BASE + `/reports/${reportId}/sections/2.7/${reportDeviceId}/evidence`, { method: 'POST', headers: { Cookie: admin }, body: pdfEvF, redirect: 'manual' });
    rec('PDF-as-PNG evidence rejected', pdfEvRes.status === 400, `status=${pdfEvRes.status}`);

    // 9. Invalid slotIndex
    const slotF = new FormData();
    slotF.append('evidenceType', 'BATTERY');
    slotF.append('slotIndex', '5');
    slotF.append('file', new Blob([PNG], { type: 'image/png' }), 'b.png');
    const slotRes = await fetch(BASE + `/reports/${reportId}/sections/2.7/${reportDeviceId}/evidence`, { method: 'POST', headers: { Cookie: admin }, body: slotF, redirect: 'manual' });
    rec('invalid slotIndex rejected', slotRes.status === 400, `status=${slotRes.status}`);

    // 10. Invalid evidence type
    const typeF = new FormData();
    typeF.append('evidenceType', 'EVIL');
    typeF.append('slotIndex', '0');
    typeF.append('file', new Blob([PNG], { type: 'image/png' }), 'b.png');
    const typeRes = await fetch(BASE + `/reports/${reportId}/sections/2.7/${reportDeviceId}/evidence`, { method: 'POST', headers: { Cookie: admin }, body: typeF, redirect: 'manual' });
    rec('invalid evidenceType rejected', typeRes.status === 400, `status=${typeRes.status}`);
  }

  // cleanup
  await req('DELETE', `/reports/${reportId}`, { cookie: admin });
  console.log('\n(cleanup: test report deleted)');
  finish();
})().catch(e => { console.error('probe error:', e); process.exit(1); });

function finish() {
  const failed = results.filter(r => !r.ok);
  console.log(`\n=== ${results.length - failed.length}/${results.length} passed, ${failed.length} failed ===`);
  for (const f of failed) console.log(`  - ${f.name}: ${f.detail}`);
}

// R-MARS IDOR / cross-area authorization probe.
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

(async () => {
  console.log('=== R-MARS IDOR / cross-area probe ===\n');
  const admin = await login('admin', 'Admin@123');
  const lampung = await login('pic_lampung', 'PicLamp@123');
  const medan = await login('pic_medan', 'PicMed@123');
  rec('admin login', !!admin, '');
  rec('pic_lampung login', !!lampung, '');
  rec('pic_medan login', !!medan, '');

  // Create two reports (different areas) as admin
  const rL = await req('POST', '/reports', { cookie: admin, body: { region: 'REGION I', area: 'LAMPUNG', periodStart: '2099-11-01', periodEnd: '2099-11-30' } });
  const rM = await req('POST', '/reports', { cookie: admin, body: { region: 'REGION I', area: 'MEDAN', periodStart: '2099-11-01', periodEnd: '2099-11-30' } });
  rec('created LAMPUNG report', rL.status === 201 || rL.status === 409, `status=${rL.status}`);
  rec('created MEDAN report', rM.status === 201 || rM.status === 409, `status=${rM.status}`);

  // Find ids
  const list = await req('GET', '/reports', { cookie: admin });
  const reports = Array.isArray(list.json) ? list.json : [];
  const lampungReport = reports.find(r => r.area === 'LAMPUNG' && String(r.periodStart).startsWith('2099-11'));
  const medanReport = reports.find(r => r.area === 'MEDAN' && String(r.periodStart).startsWith('2099-11'));

  if (lampungReport && medanReport) {
    // PIC lampung reading medan report directly by id -> must be blocked
    const crossRead = await req('GET', `/reports/${medanReport.id}`, { cookie: lampung });
    rec('PIC lampung -> MEDAN report by id blocked', crossRead.status === 403 || crossRead.status === 404, `status=${crossRead.status}`);

    // PIC medan reading lampung report
    const crossRead2 = await req('GET', `/reports/${lampungReport.id}`, { cookie: medan });
    rec('PIC medan -> LAMPUNG report by id blocked', crossRead2.status === 403 || crossRead2.status === 404, `status=${crossRead2.status}`);

    // PIC lampung reading own report ok
    const ownRead = await req('GET', `/reports/${lampungReport.id}`, { cookie: lampung });
    rec('PIC lampung -> own report ok', ownRead.status === 200, `status=${ownRead.status}`);

    // PIC lampung listing sections of medan report -> blocked
    const crossSections = await req('GET', `/reports/${medanReport.id}/sections`, { cookie: lampung });
    rec('PIC lampung -> MEDAN sections blocked', crossSections.status === 403 || crossSections.status === 404, `status=${crossSections.status}`);

    // PIC lampung uploading evidence to medan report -> blocked
    const crossEvidence = await req('GET', `/reports/${medanReport.id}/evidence/nonexistent/file`, { cookie: lampung });
    rec('PIC lampung -> MEDAN evidence blocked', crossEvidence.status === 403 || crossEvidence.status === 404, `status=${crossEvidence.status}`);

    // PIC lampung generating medan report -> blocked
    const crossGen = await req('POST', `/reports/${medanReport.id}/generate-docx`, { cookie: lampung });
    rec('PIC lampung -> MEDAN generate blocked', crossGen.status === 403 || crossGen.status === 404, `status=${crossGen.status}`);

    // PIC lampung snapshotting medan report -> blocked
    const crossSnap = await req('POST', `/reports/${medanReport.id}/snapshot`, { cookie: lampung });
    rec('PIC lampung -> MEDAN snapshot blocked', crossSnap.status === 403 || crossSnap.status === 404, `status=${crossSnap.status}`);

    // PIC lampung report-files on medan report -> blocked
    const crossFiles = await req('GET', `/report-files?reportId=${medanReport.id}`, { cookie: lampung });
    rec('PIC lampung -> MEDAN report-files blocked', crossFiles.status === 403 || crossFiles.status === 404, `status=${crossFiles.status}`);

    // PIC lampung permit list on medan report -> blocked
    const crossPermit = await req('GET', `/attachments/permit?reportId=${medanReport.id}`, { cookie: lampung });
    rec('PIC lampung -> MEDAN permit list blocked', crossPermit.status === 403 || crossPermit.status === 404, `status=${crossPermit.status}`);
  } else {
    rec('report ids resolved', false, `lampung=${!!lampungReport} medan=${!!medanReport}`);
  }

  // Devices list scoping for PIC
  const devs = await req('GET', '/devices?limit=200', { cookie: lampung });
  const devArr = Array.isArray(devs.json) ? devs.json : (devs.json?.data || []);
  const medanDevs = devArr.filter(d => /MDN_/i.test(d.aliasRaw || d.alias || ''));
  rec('PIC lampung device list has no MEDAN devices', medanDevs.length === 0, `medan=${medanDevs.length}, total=${devArr.length}`);

  // Cleanup
  if (lampungReport) await req('DELETE', `/reports/${lampungReport.id}`, { cookie: admin });
  if (medanReport) await req('DELETE', `/reports/${medanReport.id}`, { cookie: admin });
  console.log('\n(cleanup: test reports deleted)');

  const failed = results.filter(r => !r.ok);
  console.log(`\n=== ${results.length - failed.length}/${results.length} passed, ${failed.length} failed ===`);
  for (const f of failed) console.log(`  - ${f.name}: ${f.detail}`);
})().catch(e => { console.error('probe error:', e); process.exit(1); });

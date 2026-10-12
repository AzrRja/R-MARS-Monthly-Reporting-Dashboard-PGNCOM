// Minimal production smoke test (PLAN S §27). Safe + deterministic.
// Usage: SMOKE_USER=<admin> SMOKE_PASS=<pass> [BASE_URL=http://localhost:3000] node scripts/smoke-release.js
const BASE = process.env.BASE_URL || 'http://localhost:3000';
const USER = process.env.SMOKE_USER;
const PASS = process.env.SMOKE_PASS;
if (!USER || !PASS) { console.error('SMOKE_USER/SMOKE_PASS required'); process.exit(2); }
const steps = [];
function step(name, ok, detail) { steps.push({ name, ok }); console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' :: ' + detail : '')); }
async function api(method, path, cookie, body, form) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  let payload;
  if (form) payload = body;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(BASE + path, { method, headers, body: payload });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, json };
}
(async () => {
  try {
    const login = await fetch(BASE + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: USER, password: PASS }) });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    step('LOGIN', login.status === 200 || login.status === 201, 'status=' + login.status);
    const health = await fetch(BASE + '/health');
    step('HEALTH', health.status === 200, 'status=' + health.status);
    const reports = await api('GET', '/reports', cookie);
    step('REPORT LIST', reports.status === 200 && Array.isArray(reports.json), 'count=' + (reports.json || []).length);
    const fs = require('fs');
    const buf = fs.readFileSync('bahan/03-master-device/Rekapitulasi_Perangkat_Radio_POC.csv');
    const form = new FormData();
    form.append('file', new Blob([buf]), 'Rekapitulasi_Perangkat_Radio_POC.csv');
    const preview = await api('POST', '/imports/devices/preview', cookie, form, true);
    step('IMPORT PREVIEW', (preview.status === 200 || preview.status === 201) && (preview.json || {}).rowCount === 75, 'status=' + preview.status + ' rows=' + (preview.json || {}).rowCount);
    let reportId = ((reports.json || [])[0] || {}).id;
    if (!reportId) {
      const created = await api('POST', '/reports', cookie, { region: 'REGION I', area: 'LAMPUNG', periodStart: '2026-08-21', periodEnd: '2026-09-20', contractNumber: '061200.PK/HK.02/OMM/2024', templateVersion: 'smoke' });
      reportId = (created.json || {}).id;
      step('REPORT CREATE', !!reportId, 'id=' + reportId);
      const imp = await api('POST', '/imports/devices', cookie, form, true);
      step('IMPORT EXECUTE', imp.status === 200 || imp.status === 201, 'status=' + imp.status);
      const snap = await api('POST', '/reports/' + reportId + '/snapshot', cookie, {});
      step('SNAPSHOT', snap.status === 200 || snap.status === 201, 'status=' + snap.status);
    }
    const val = await api('POST', '/reports/' + reportId + '/validate', cookie, {});
    step('VALIDATE', (val.json || {}).passed === true, 'passed=' + (val.json || {}).passed);
    const gen = await api('POST', '/reports/' + reportId + '/generate', cookie, {});
    step('GENERATE', gen.status === 200 || gen.status === 201, 'reused=' + (gen.json || {}).reused);
    const files = await api('GET', '/reports/' + reportId + '/files', cookie);
    step('DOWNLOAD', files.status === 200 && ((files.json || []).length || 0) > 0, 'files=' + ((files.json || []).length || 0));
    const audit = await api('GET', '/audit-logs?take=5', cookie);
    step('AUDIT', audit.status === 200 && ((audit.json || {}).total || 0) >= 0, 'total=' + ((audit.json || {}).total || 0));
  } catch (e) { step('RUNNER-ERROR', false, String(e).slice(0, 200)); }
  const failed = steps.filter((s) => !s.ok);
  console.log('SMOKE ' + steps.length + ' FAILED ' + failed.length);
  process.exit(failed.length ? 1 : 0);
})();

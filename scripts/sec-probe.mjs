// R-MARS dynamic security probe — read-only, non-destructive.
// Exercises authN/authZ, IDOR, validation, headers, rate limiting.
const BASE = process.env.SEC_BASE || 'http://localhost:3100';
const ADMIN = { username: 'admin', password: 'Admin@123' };
const PIC = { username: 'pic_lampung', password: 'PicLamp@123' };

const results = [];
function rec(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
}

async function req(method, path, { body, token, cookie, headers } = {}) {
  const h = { ...(headers || {}) };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (token) h['Authorization'] = `Bearer ${token}`;
  if (cookie) h['Cookie'] = cookie;
  const res = await fetch(BASE + path, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  });
  let text = '';
  try { text = await res.text(); } catch {}
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, headers: res.headers, text, json };
}

async function login(creds) {
  const res = await req('POST', '/auth/login', { body: creds });
  const setCookie = res.headers.get('set-cookie') || '';
  const m = setCookie.match(/rmars_token=([^;]+)/);
  return { status: res.status, token: res.json?.accessToken, cookie: m ? `rmars_token=${m[1]}` : null, body: res.json };
}

(async () => {
  console.log('=== R-MARS security probe ===\n');

  // 1. Health is public, leaks nothing sensitive
  const health = await req('GET', '/health');
  rec('health public + minimal', health.status === 200 && health.json?.ok === true && !/secret|password|jwt/i.test(health.text), `status=${health.status}`);

  // 2. Unauthenticated access to protected routes must be 401
  for (const p of ['/auth/me', '/reports', '/devices', '/imports', '/areas']) {
    const r = await req('GET', p);
    rec(`unauth ${p} -> 401`, r.status === 401, `status=${r.status}`);
  }

  // 3. Login with bad creds -> 401
  const bad = await req('POST', '/auth/login', { body: { username: 'admin', password: 'wrongwrong' } });
  rec('bad login -> 401', bad.status === 401, `status=${bad.status}`);

  // 4. Login DTO validation (short password) -> 400
  const shortPw = await req('POST', '/auth/login', { body: { username: 'admin', password: 'x' } });
  rec('login DTO validation -> 400', shortPw.status === 400, `status=${shortPw.status}`);

  // 5. Valid admin login
  const admin = await login(ADMIN);
  rec('admin login ok', admin.status === 200 || admin.status === 201, `status=${admin.status}, cookie=${!!admin.cookie}`);
  if (!admin.cookie) { console.log('cannot continue without admin session'); return finish(); }

  // 6. Cookie flags
  const loginRaw = await req('POST', '/auth/login', { body: ADMIN });
  const sc = loginRaw.headers.get('set-cookie') || '';
  rec('cookie HttpOnly', /HttpOnly/i.test(sc), sc.slice(0, 120));
  rec('cookie SameSite', /SameSite/i.test(sc), sc.slice(0, 120));

  // 7. /auth/me returns identity, no passwordHash
  const me = await req('GET', '/auth/me', { cookie: admin.cookie });
  rec('me returns user, no hash', me.status === 200 && me.json?.username === 'admin' && !('passwordHash' in (me.json || {})), `status=${me.status}`);

  // 8. Extra fields rejected (forbidNonWhitelisted)
  const extra = await req('POST', '/auth/login', { body: { username: 'admin', password: 'Admin@123', isAdmin: true } });
  rec('extra field rejected -> 400', extra.status === 400, `status=${extra.status}`);

  // 9. JWT tampering: alg=none
  const noneTok = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url') + '.' +
                  Buffer.from(JSON.stringify({ sub: 'x', role: 'ADMIN' })).toString('base64url') + '.';
  const noneRes = await req('GET', '/auth/me', { token: noneTok });
  rec('alg=none rejected', noneRes.status === 401, `status=${noneRes.status}`);

  // 10. JWT tampering: modified payload, original signature
  if (admin.token) {
    const parts = admin.token.split('.');
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    payload.role = 'ADMIN';
    const forged = parts[0] + '.' + Buffer.from(JSON.stringify(payload)).toString('base64url') + '.' + parts[2];
    const forgedRes = await req('GET', '/auth/me', { token: forged });
    rec('tampered JWT rejected', forgedRes.status === 401, `status=${forgedRes.status}`);
  }

  // 11. PIC cannot access ADMIN-only routes
  const pic = await login(PIC);
  rec('pic login ok', pic.status === 200 || pic.status === 201, `status=${pic.status}`);
  if (pic.cookie) {
    const usersList = await req('GET', '/auth/users', { cookie: pic.cookie });
    rec('PIC -> /auth/users 403', usersList.status === 403, `status=${usersList.status}`);
    const createUser = await req('POST', '/auth/users', { cookie: pic.cookie, body: { username: 'hacker', password: 'hacker123', role: 'ADMIN' } });
    rec('PIC -> create user 403', createUser.status === 403, `status=${createUser.status}`);
    const createReport = await req('POST', '/reports', { cookie: pic.cookie, body: { region: 'R1', area: 'LAMPUNG', periodStart: '2026-01-01', periodEnd: '2026-01-31' } });
    rec('PIC -> create report 403', createReport.status === 403, `status=${createReport.status}`);
  }

  // 12. Admin can list users, no passwordHash leaks
  const users = await req('GET', '/auth/users', { cookie: admin.cookie });
  const leak = users.text.includes('passwordHash') || users.text.includes('$2');
  rec('users list no hash leak', users.status === 200 && !leak, `status=${users.status}, leak=${leak}`);

  // 13. IDOR: PIC lampung accessing a non-lampung report (if any exist)
  const allReports = await req('GET', '/reports', { cookie: admin.cookie });
  const reports = Array.isArray(allReports.json) ? allReports.json : (allReports.json?.data || []);
  const nonLampung = reports.find(r => String(r.area || '').toUpperCase() !== 'LAMPUNG');
  if (nonLampung && pic.cookie) {
    const idor = await req('GET', `/reports/${nonLampung.id}`, { cookie: pic.cookie });
    rec('PIC cross-area report blocked', idor.status === 403 || idor.status === 404, `area=${nonLampung.area}, status=${idor.status}`);
  } else {
    rec('PIC cross-area report blocked', true, 'no non-lampung report to test');
  }

  // 14. Invalid area on report create -> 400
  const badArea = await req('POST', '/reports', { cookie: admin.cookie, body: { region: 'R1', area: 'NOTREAL', periodStart: '2026-02-01', periodEnd: '2026-02-28' } });
  rec('invalid area rejected', badArea.status === 400, `status=${badArea.status}`);

  // 15. Path traversal in param
  const trav = await req('GET', '/reports/..%2f..%2fetc%2fpasswd', { cookie: admin.cookie });
  rec('path traversal param handled', trav.status === 404 || trav.status === 400, `status=${trav.status}`);

  // 16. Security headers
  const hres = await req('GET', '/health');
  const xcto = hres.headers.get('x-content-type-options');
  const xfo = hres.headers.get('x-frame-options');
  rec('X-Content-Type-Options nosniff', xcto === 'nosniff', `xcto=${xcto}`);
  rec('X-Frame-Options present', !!xfo, `xfo=${xfo}`);

  // 17. CORS: disallowed origin must not get ACAO
  const cors = await fetch(BASE + '/health', { headers: { Origin: 'http://evil.example' } });
  const acao = cors.headers.get('access-control-allow-origin');
  rec('CORS blocks unknown origin', acao !== 'http://evil.example' && acao !== '*', `acao=${acao}`);

  // 18. Rate limiting on login (limit 10/min). Fire 15 rapid bad logins.
  let got429 = false;
  for (let i = 0; i < 15; i++) {
    const r = await req('POST', '/auth/login', { body: { username: 'admin', password: 'bad' + i } });
    if (r.status === 429) { got429 = true; break; }
  }
  rec('login rate limit enforced (429)', got429, got429 ? 'got 429' : 'no 429 in 15 attempts');

  finish();
})().catch(e => { console.error('probe error:', e); process.exit(1); });

function finish() {
  const failed = results.filter(r => !r.ok);
  console.log(`\n=== ${results.length - failed.length}/${results.length} passed, ${failed.length} failed ===`);
  if (failed.length) {
    console.log('\nFAILURES (manual review):');
    for (const f of failed) console.log(`  - ${f.name}: ${f.detail}`);
  }
}

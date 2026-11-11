const { PrismaClient } = require('@prisma/client');
const http = require('http');
const p = new PrismaClient();
let TOKEN = '';

function req(method, path, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, 'http://localhost:3100');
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
  let allPass = true;
  function check(label, condition, detail) {
    const status = condition ? 'PASS' : 'FAIL';
    if (!condition) allPass = false;
    console.log(`  [${status}] ${label}${detail ? ': ' + detail : ''}`);
  }

  // 1. Area state
  console.log('=== 1. Area State ===');
  const allAreas = await p.area.findMany({ orderBy: { sortOrder: 'asc' } });
  const activeAreas = allAreas.filter(a => a.isActive);
  const inactiveAreas = allAreas.filter(a => !a.isActive);

  check('Total areas in DB', allAreas.length === 7, `found ${allAreas.length}`);
  check('Active areas count', activeAreas.length === 5, `found ${activeAreas.length}`);
  check('Inactive areas count', inactiveAreas.length === 2, `found ${inactiveAreas.length}`);

  const activeCodes = activeAreas.map(a => a.code).sort();
  check('Active codes match expected', JSON.stringify(activeCodes) === JSON.stringify(['BATAM','DUMAI','LAMPUNG','MEDAN','PALEMBANG']), activeCodes.join(','));

  const jambiArea = allAreas.find(a => a.code === 'JAMBI');
  const bklArea = allAreas.find(a => a.code === 'BENGKULU');
  check('JAMBI exists but inactive', jambiArea && !jambiArea.isActive, `active:${jambiArea?.isActive}`);
  check('BENGKULU exists but inactive', bklArea && !bklArea.isActive, `active:${bklArea?.isActive}`);

  for (const a of activeAreas) {
    console.log(`    ${a.code} | ${a.name} | ACTIVE | sort:${a.sortOrder}`);
  }
  for (const a of inactiveAreas) {
    console.log(`    ${a.code} | ${a.name} | INACTIVE | sort:${a.sortOrder}`);
  }

  // 2. UserArea state
  console.log('\n=== 2. UserArea State ===');
  const remainingUA = await p.userArea.findMany({
    where: { areaCode: { in: ['JAMBI', 'BENGKULU'] } }
  });
  check('No UserArea for JAMBI/BENGKULU', remainingUA.length === 0, `found ${remainingUA.length}`);

  const allUA = await p.userArea.findMany({ include: { user: { select: { username: true } } } });
  console.log(`  Remaining UserArea assignments (${allUA.length}):`);
  for (const ua of allUA) {
    console.log(`    ${ua.user.username} -> ${ua.areaCode}`);
  }

  // 3. Report deletion verification
  console.log('\n=== 3. Report Deletion ===');
  const deletedReports = await p.report.findMany({
    where: { id: { in: ['cmvq6mrv500067kewzbzemyyk', 'cmvq6mrvp00077kewjicfd5lw'] } }
  });
  check('JAMBI test report deleted', deletedReports.filter(r => r.id === 'cmvq6mrv500067kewzbzemyyk').length === 0);
  check('BENGKULU test report deleted', deletedReports.filter(r => r.id === 'cmvq6mrvp00077kewjicfd5lw').length === 0);

  const invalidReports = await p.report.findMany({ where: { area: { in: ['JAMBI', 'BENGKULU'] } } });
  check('No reports remain for invalid areas', invalidReports.length === 0, `found ${invalidReports.length}`);

  const totalReports = await p.report.count();
  check('Report count decreased by 2', totalReports === 9, `was 11, now ${totalReports}`);

  // 4. PIC account preservation
  console.log('\n=== 4. PIC Account Preservation ===');
  const pics = await p.user.findMany({
    where: { username: { in: ['pic_jambi', 'pic_bengkulu'] } },
    select: { id: true, username: true, role: true }
  });
  check('pic_jambi still exists', pics.some(u => u.username === 'pic_jambi'));
  check('pic_bengkulu still exists', pics.some(u => u.username === 'pic_bengkulu'));
  for (const u of pics) {
    console.log(`    ${u.username} (${u.role}) | id:${u.id}`);
  }

  // 5. Unrelated data preservation
  console.log('\n=== 5. Unrelated Data Preservation ===');
  const totalDevices = await p.device.count();
  const totalUsers = await p.user.count();
  check('Device count unchanged', totalDevices === 77, `was 77, now ${totalDevices}`);
  check('User count unchanged', totalUsers === 6, `was 6, now ${totalUsers}`);

  // 6. GET /areas API verification
  console.log('\n=== 6. GET /areas API ===');
  await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
  const areasResp = await req('GET', '/areas');
  check('/areas returns HTTP 200', areasResp.status === 200, `got ${areasResp.status}`);
  const apiAreas = Array.isArray(areasResp.data) ? areasResp.data : [];
  check('/areas returns exactly 5 areas', apiAreas.length === 5, `got ${apiAreas.length}`);
  const apiCodes = apiAreas.map(a => a.code).sort();
  check('/areas codes match expected', JSON.stringify(apiCodes) === JSON.stringify(['BATAM','DUMAI','LAMPUNG','MEDAN','PALEMBANG']), apiCodes.join(','));
  check('/areas excludes JAMBI', !apiAreas.some(a => a.code === 'JAMBI'));
  check('/areas excludes BENGKULU', !apiAreas.some(a => a.code === 'BENGKULU'));
  for (const a of apiAreas) {
    console.log(`    ${a.code} | ${a.name}`);
  }

  console.log('\n=== OVERALL RESULT ===');
  console.log(allPass ? '  ALL CHECKS PASSED' : '  SOME CHECKS FAILED — review above');

  await p.$disconnect();
})();

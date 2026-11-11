const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  let abort = false;

  // 1. Confirm DB target
  const dbInfo = await p.$queryRaw`SELECT current_database() AS db, inet_server_addr() AS host, inet_server_port() AS port`;
  console.log('=== 1. Database Target ===');
  console.log(`  Database: ${dbInfo[0].db}`);
  console.log(`  Host: ${dbInfo[0].host}`);
  console.log(`  Port: ${dbInfo[0].port}`);
  if (dbInfo[0].db !== 'rmars_dev') {
    console.log('  ERROR: Wrong database! Expected rmars_dev.');
    abort = true;
  }

  // 2. PostgreSQL health
  const health = await p.$queryRaw`SELECT 1 AS ok`;
  console.log('\n=== 2. PostgreSQL Health ===');
  console.log(`  Query test: ${health[0].ok === 1 ? 'OK' : 'FAIL'}`);

  // 3. Five valid areas exist and are active
  console.log('\n=== 3. Valid Areas ===');
  const validCodes = ['LAMPUNG', 'MEDAN', 'BATAM', 'DUMAI', 'PALEMBANG'];
  const validAreas = await p.area.findMany({ where: { code: { in: validCodes } }, orderBy: { sortOrder: 'asc' } });
  for (const a of validAreas) {
    const status = a.isActive ? 'ACTIVE' : 'INACTIVE';
    console.log(`  ${a.code} | ${a.name} | ${status} | sort:${a.sortOrder}`);
    if (!a.isActive) {
      console.log(`  ERROR: ${a.code} should be active but is not!`);
      abort = true;
    }
  }
  if (validAreas.length !== 5) {
    console.log(`  ERROR: Expected 5 valid areas, found ${validAreas.length}`);
    abort = true;
  }

  // 4. JAMBI and BENGKULU area records exist and are currently active
  console.log('\n=== 4. Invalid Area Records (pre-mutation) ===');
  const invalidAreas = await p.area.findMany({ where: { code: { in: ['JAMBI', 'BENGKULU'] } } });
  for (const a of invalidAreas) {
    console.log(`  ${a.code} | ${a.name} | active:${a.isActive} | sort:${a.sortOrder} | id:${a.id}`);
  }
  if (invalidAreas.length !== 2) {
    console.log(`  ERROR: Expected 2 invalid area records, found ${invalidAreas.length}`);
    abort = true;
  }

  // 5. UserArea assignments for JAMBI/BENGKULU
  console.log('\n=== 5. UserArea Assignments to Remove ===');
  const uas = await p.userArea.findMany({
    where: { areaCode: { in: ['JAMBI', 'BENGKULU'] } },
    include: { user: { select: { username: true, role: true } } }
  });
  for (const ua of uas) {
    console.log(`  ${ua.user.username} (${ua.user.role}) -> ${ua.areaCode} | id:${ua.id}`);
  }
  if (uas.length !== 2) {
    console.log(`  ERROR: Expected 2 UserArea rows, found ${uas.length}`);
    abort = true;
  }

  // 6. Target reports — verify IDs, area, and emptiness
  console.log('\n=== 6. Target Test Reports ===');
  const targetIds = ['cmvq6mrv500067kewzbzemyyk', 'cmvq6mrvp00077kewjicfd5lw'];
  const reports = await p.report.findMany({
    where: { id: { in: targetIds } },
    include: { reportDevices: true, permitAttachments: true, reportFiles: true }
  });

  for (const r of reports) {
    console.log(`  ID: ${r.id}`);
    console.log(`    Area: ${r.area}, Status: ${r.status}`);
    console.log(`    Period: ${r.periodStart.toISOString().slice(0,10)} - ${r.periodEnd.toISOString().slice(0,10)}`);
    console.log(`    ReportDevices: ${r.reportDevices.length}, Permits: ${r.permitAttachments.length}, Files: ${r.reportFiles.length}`);

    if (!['JAMBI', 'BENGKULU'].includes(r.area)) {
      console.log(`    ERROR: Report area is ${r.area}, expected JAMBI or BENGKULU!`);
      abort = true;
    }
    if (r.reportDevices.length > 0 || r.permitAttachments.length > 0 || r.reportFiles.length > 0) {
      console.log(`    ERROR: Report has dependent data!`);
      abort = true;
    }

    // Check all section-entry tables
    const counts = {
      preventiveScheduleEntry: await p.preventiveScheduleEntry.count({ where: { reportId: r.id } }),
      callDurationEntry: await p.callDurationEntry.count({ where: { reportId: r.id } }),
      deviceManagementEntry: await p.deviceManagementEntry.count({ where: { reportId: r.id } }),
      preventiveInspectionEntry: await p.preventiveInspectionEntry.count({ where: { reportId: r.id } }),
      correctiveMaintenanceEntry: await p.correctiveMaintenanceEntry.count({ where: { reportId: r.id } }),
      reportScheduleLink: await p.reportScheduleLink.count({ where: { reportId: r.id } }),
      reportEvidence: await p.reportEvidence.count({ where: { reportId: r.id } }),
    };
    const totalDeps = Object.values(counts).reduce((a, b) => a + b, 0);
    console.log(`    Section entries total: ${totalDeps} (${Object.entries(counts).filter(([k,v]) => v > 0).map(([k,v]) => `${k}:${v}`).join(', ') || 'none'})`);
    if (totalDeps > 0) {
      console.log(`    ERROR: Report has dependent section entries!`);
      abort = true;
    }
  }
  if (reports.length !== 2) {
    console.log(`  ERROR: Expected 2 target reports, found ${reports.length}`);
    abort = true;
  }

  // 7. PIC accounts exist
  console.log('\n=== 7. PIC Accounts (must be preserved) ===');
  const pics = await p.user.findMany({
    where: { username: { in: ['pic_jambi', 'pic_bengkulu'] } },
    select: { id: true, username: true, role: true }
  });
  for (const u of pics) {
    console.log(`  ${u.username} (${u.role}) | id:${u.id}`);
  }
  if (pics.length !== 2) {
    console.log(`  WARNING: Expected 2 PIC accounts, found ${pics.length}`);
  }

  // 8. Total record counts before mutation (baseline)
  console.log('\n=== 8. Baseline Counts ===');
  const totalReports = await p.report.count();
  const totalDevices = await p.device.count();
  const totalUserAreas = await p.userArea.count();
  const totalUsers = await p.user.count();
  const totalAreas = await p.area.count();
  console.log(`  Reports: ${totalReports}`);
  console.log(`  Devices: ${totalDevices}`);
  console.log(`  UserAreas: ${totalUserAreas}`);
  console.log(`  Users: ${totalUsers}`);
  console.log(`  Areas: ${totalAreas}`);

  console.log('\n=== PRECONDITION RESULT ===');
  if (abort) {
    console.log('  ABORT: One or more preconditions failed. Do NOT proceed with mutations.');
  } else {
    console.log('  ALL PRECONDITIONS PASSED. Safe to proceed with transaction.');
  }

  await p.$disconnect();
})();

const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  // Find TEST001 and TEST003
  const testDevices = await p.device.findMany({
    where: { OR: [{ serialNumber: 'TEST001' }, { serialNumber: 'TEST003' }] },
    include: { reportDevices: { select: { reportId: true, createdAt: true } } },
  });

  console.log('=== Test Device Records ===');
  for (const d of testDevices) {
    console.log(`\nDevice: ${d.aliasRaw}`);
    console.log(`  ID: ${d.id}`);
    console.log(`  SN: ${d.serialNumber} | Sub: ${d.subscribeNumber}`);
    console.log(`  Location: ${d.location}`);
    console.log(`  Created: ${d.createdAt.toISOString()}`);
    console.log(`  Condition: ${d.condition}`);
    console.log(`  Report snapshots referencing this device: ${d.reportDevices.length}`);
    if (d.reportDevices.length > 0) {
      d.reportDevices.forEach(rd => console.log(`    Report: ${rd.reportId} (snapshotted: ${rd.createdAt.toISOString()})`));
    }
  }

  // Check if any reports reference these devices
  const reportIds = [...new Set(testDevices.flatMap(d => d.reportDevices.map(rd => rd.reportId)))];
  if (reportIds.length > 0) {
    console.log('\n=== Reports Referencing Test Devices ===');
    const reports = await p.report.findMany({ where: { id: { in: reportIds } }, select: { id: true, area: true, status: true, periodStart: true, periodEnd: true } });
    reports.forEach(r => console.log(`  ${r.id} | ${r.area} | ${r.status} | ${r.periodStart.toISOString().slice(0,10)} - ${r.periodEnd.toISOString().slice(0,10)}`));
  } else {
    console.log('\nNo reports reference these test devices.');
  }

  // Check condition history
  for (const d of testDevices) {
    const history = await p.deviceConditionHistory.count({ where: { deviceId: d.id } });
    console.log(`\nCondition history entries for ${d.aliasRaw}: ${history}`);
  }

  await p.$disconnect();
})();

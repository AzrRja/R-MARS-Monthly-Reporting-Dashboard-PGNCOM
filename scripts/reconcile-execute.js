const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  const targetReportIds = ['cmvq6mrv500067kewzbzemyyk', 'cmvq6mrvp00077kewjicfd5lw'];
  const invalidCodes = ['JAMBI', 'BENGKULU'];

  console.log('=== BEGINNING TRANSACTION ===\n');

  try {
    const result = await p.$transaction(async (tx) => {
      // Step A: Delete UserArea assignments for JAMBI/BENGKULU
      const uaDeleted = await tx.userArea.deleteMany({
        where: { areaCode: { in: invalidCodes } }
      });
      console.log(`Step A — UserArea deleted: ${uaDeleted.count} rows (expected: 2)`);
      if (uaDeleted.count !== 2) {
        throw new Error(`ABORT: UserArea delete affected ${uaDeleted.count} rows, expected 2`);
      }

      // Step B: Re-verify target reports inside transaction before deleting
      const preCheck = await tx.report.findMany({
        where: { id: { in: targetReportIds } },
        include: { reportDevices: true }
      });
      if (preCheck.length !== 2) {
        throw new Error(`ABORT: Expected 2 target reports in transaction, found ${preCheck.length}`);
      }
      for (const r of preCheck) {
        if (!invalidCodes.includes(r.area)) {
          throw new Error(`ABORT: Report ${r.id} has area ${r.area}, expected JAMBI or BENGKULU`);
        }
        if (r.reportDevices.length > 0) {
          throw new Error(`ABORT: Report ${r.id} has ${r.reportDevices.length} reportDevices inside transaction`);
        }
      }
      console.log(`Step B pre-check — Both reports verified as JAMBI/BENGKULU with 0 devices`);

      const reportsDeleted = await tx.report.deleteMany({
        where: { id: { in: targetReportIds } }
      });
      console.log(`Step B — Reports deleted: ${reportsDeleted.count} rows (expected: 2)`);
      if (reportsDeleted.count !== 2) {
        throw new Error(`ABORT: Report delete affected ${reportsDeleted.count} rows, expected 2`);
      }

      // Step C: Deactivate JAMBI and BENGKULU area records
      const areasUpdated = await tx.area.updateMany({
        where: { code: { in: invalidCodes } },
        data: { isActive: false }
      });
      console.log(`Step C — Areas deactivated: ${areasUpdated.count} rows (expected: 2)`);
      if (areasUpdated.count !== 2) {
        throw new Error(`ABORT: Area update affected ${areasUpdated.count} rows, expected 2`);
      }

      return { uaDeleted: uaDeleted.count, reportsDeleted: reportsDeleted.count, areasUpdated: areasUpdated.count };
    });

    console.log('\n=== TRANSACTION COMMITTED SUCCESSFULLY ===');
    console.log(`  UserArea rows deleted: ${result.uaDeleted}`);
    console.log(`  Reports deleted: ${result.reportsDeleted}`);
    console.log(`  Areas deactivated: ${result.areasUpdated}`);

  } catch (e) {
    console.log(`\n=== TRANSACTION ROLLED BACK ===`);
    console.log(`  Error: ${e.message}`);
    console.log('  No changes were committed.');
  }

  await p.$disconnect();
})();

/**
 * MANUAL, DESTRUCTIVE tool — moved out of `test/` in Phase 2C.
 * It DELETES every LAMPUNG report whose period falls inside Aug–Sep 2026 before
 * creating a new one, and it does not remove the report it creates.
 * Run only against a local/dev database, deliberately, by hand.
 */
const { PrismaClient } = require('@prisma/client');
const PizZip = require('pizzip');
const fs = require('fs');

const prisma = new PrismaClient();

async function main() {
  const periodStart = new Date('2026-08-21');
  const periodEnd = new Date('2026-09-20');

  console.log('=== Test: Create fresh report for LAMPUNG (2026-08-21 to 2026-09-20) ===\n');

  console.log('Step 1: Clean existing reports for this period...');
  const existingReports = await prisma.report.findMany({
    where: {
      area: 'LAMPUNG',
      periodStart: { gte: new Date('2026-08-01') },
      periodEnd: { lte: new Date('2026-09-30') },
    },
  });
  
  for (const report of existingReports) {
    await prisma.report.delete({
      where: { id: report.id },
    });
    console.log(`  Deleted: ${report.id}`);
  }
  console.log('  Done.\n');

  console.log('Step 2: Create new report...');
  const report = await prisma.report.create({
    data: {
      region: 'REGION I',
      area: 'LAMPUNG',
      periodStart: periodStart,
      periodEnd: periodEnd,
      contractNumber: '061200.PK/HK.02/OMM/2024',
      templateVersion: 'UNKNOWN', // Will be updated by workflow
      status: 'DRAFT',
    },
  });
  console.log(`  Report ID: ${report.id}`);
  console.log(`  Region: ${report.region}`);
  console.log(`  Area: ${report.area}`);
  console.log(`  Period: ${report.periodStart.toISOString().split('T')[0]} to ${report.periodEnd.toISOString().split('T')[0]}`);
  console.log(`  Contract: ${report.contractNumber}`);
  console.log('  Done.\n');

  await prisma.$disconnect();
  console.log('Report created successfully. Run the full workflow to generate DOCX.');
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});

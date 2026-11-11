/**
 * HISTORICAL manual probe - moved out of `test/` in Phase 2C.
 * NOT runnable as-is: it `require`s TypeScript sources (needs a ts-node
 * loader) and still builds ReportGeneratorService with the pre-Phase-2A
 * signature. Its step 1 also DELETES matching LAMPUNG reports.
 * Kept for reference; do not wire it into any automated command.
 */
const { ReportsService } = require('../src/reports/reports.service');
const { AuditService } = require('../src/audit/audit.service');
const { ReportWorkflowService } = require('../src/reports/report-workflow.service');
const { ReportValidationService } = require('../src/reports/report-validation.service');
const { ReportAssemblyService } = require('../src/report-assembly/report-assembly.service');
const { DocxTemplateService } = require('../src/report-generator/docx-template.service');
const { ReportGeneratorService } = require('../src/report-generator/report-generator.service');
const { Section21Service } = require('../src/report-generator/section/section-21.service');
const { Section22Service } = require('../src/report-generator/section/section-22.service');
const { Section23Service } = require('../src/report-generator/section/section-23.service');
const { Section24Service } = require('../src/report-generator/section/section-24.service');
const { Section25Service } = require('../src/report-generator/section/section-25.service');
const { Section26Service } = require('../src/report-generator/section/section-26.service');
const { Section27Service } = require('../src/report-generator/section/section-27.service');
const { DocxStructureValidator } = require('../src/report-generator/validation/docx-structure.validator');
const { DocxFidelityValidator } = require('../src/report-generator/validation/docx-fidelity.validator');
const { LocalFileStorage } = require('../src/storage/file-storage');
const { PrismaService } = require('../src/prisma/prisma.service');
const PizZip = require('pizzip');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ACTOR = { userId: 'u-admin-1', role: 'ADMIN', username: 'admin' };

async function run() {
  // Isolated temp storage root: never write into cwd/generated.
  const storageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rmars-emptytest-'));
  const prisma = new PrismaService();
  const auditService = new AuditService(prisma);
  const reportsService = new ReportsService(prisma, auditService);
  const tpl = new DocxTemplateService();
  const assembly = new ReportAssemblyService(prisma);
  const validation = new ReportValidationService(assembly);
  const structValidator = new DocxStructureValidator(tpl);
  const fidelityValidator = new DocxFidelityValidator();
  const s21 = new Section21Service(tpl);
  const s22 = new Section22Service(tpl);
  const s23 = new Section23Service(tpl);
  const s24 = new Section24Service(tpl);
  const s25 = new Section25Service(tpl);
  const s26 = new Section26Service(tpl);
  const s27 = new Section27Service(tpl);
  const gen = new ReportGeneratorService(prisma, tpl, structValidator, fidelityValidator, s21, s22, s23, s24, s25, s26, s27, assembly, storageRoot);
  const workflow = new ReportWorkflowService(prisma, validation, assembly, tpl, gen, auditService, new LocalFileStorage(storageRoot));

  const periodStart = '2026-08-21';
  const periodEnd = '2026-09-20';

  const dto = {
    region: 'REGION I',
    area: 'LAMPUNG',
    periodStart: periodStart,
    periodEnd: periodEnd,
    contractNumber: '061200.PK/HK.02/OMM/2024',
  };

  console.log('=== Creating fresh empty report test ===\n');

  console.log('Step 1: Clean existing report data for LAMPUNG in this period...');
  const existingReports = await prisma.report.findMany({
    where: {
      area: 'LAMPUNG',
      periodStart: new Date(periodStart),
      periodEnd: new Date(periodEnd),
    },
  });
  for (const report of existingReports) {
    await prisma.report.delete({
      where: { id: report.id },
    });
    console.log(`  Deleted existing report: ${report.id}`);
  }
  console.log('  Done.\n');

  console.log('Step 2: Create new report...');
  const report = await reportsService.create(dto);
  console.log(`  Report ID: ${report.id}`);
  console.log(`  Region: ${report.region}`);
  console.log(`  Area: ${report.area}`);
  console.log(`  Period: ${report.periodStart.toISOString().split('T')[0]} to ${report.periodEnd.toISOString().split('T')[0]}`);
  console.log(`  Contract: ${report.contractNumber}`);
  console.log('  Done.\n');

  console.log('Step 3: Snapshot report...');
  await reportsService.snapshotReportInternal(report.id);
  console.log('  Done.\n');

  console.log('Step 4: Generate report (NO Section 2.1-2.7 data)...');
  let genResult;
  try {
    genResult = await workflow.generateReport(report.id, ACTOR);
    console.log(`  Status: ${genResult.status}`);
    console.log(`  Report Version: ${genResult.reportVersion}`);
  } catch (e) {
    console.error('  Generation failed:', e);
    await prisma.$disconnect();
    process.exit(1);
  }
  console.log('  Done.\n');

  if (genResult.reportFile) {
    console.log('Step 5: Download DOCX and check for forbidden strings...');
    const download = await workflow.downloadFile(report.id, genResult.reportFile.id);
    const buffer = download.buffer;

    const zip = new PizZip(buffer);
    const docXml = zip.file('word/document.xml')?.asText();

    console.log('\n=== Forbidden String Checks ===');
    const forbiddenStrings = [
      '2025-02-20',
      'sharepoint.example.com',
      'example.com/sample_url',
      '0000175',
      '{Jadwal Rencana',
      '{Jadwal Realisasi',
      '{GAMBAR EVIDENCE',
    ];
    let foundForbidden = false;
    for (const str of forbiddenStrings) {
      const found = docXml.includes(str);
      console.log(`${found ? 'FOUND' : 'absent'}: "${str}"`);
      if (found) foundForbidden = true;
    }

    console.log('\n=== Generated DOCX Info ===');
    console.log(`Filename: ${genResult.reportFile.fileName}`);
    console.log(`File ID: ${genResult.reportFile.id}`);
    console.log(`Template Version: ${genResult.reportFile.templateVersion}`);
    console.log(`File Size: ${genResult.reportFile.fileSize} bytes`);

    if (foundForbidden) {
      console.log('\n⚠️  WARNING: Forbidden strings found in DOCX!');
    } else {
      console.log('\n✓ SUCCESS: No forbidden strings found in DOCX.');
    }

    const testDocxPath = path.join(storageRoot, 'test_empty_report.docx');
    fs.writeFileSync(testDocxPath, buffer);
    console.log(`\nDOCX saved to: ${testDocxPath}`);

    console.log('\nStep 6: Generate PDF via Gotenberg...');
    try {
      const gotenbergResult = await workflow.downloadFile(report.id, genResult.reportFile.id);
      console.log('  PDF generation completed successfully.');
      console.log(`  Same file as DOCX (PDF generated separately in workflow).`);
    } catch (pdfErr) {
      console.error('  PDF generation failed:', pdfErr.message);
    }
  }

  await prisma.$disconnect();
  // Only the exact temp dir created above is removed.
  fs.rmSync(storageRoot, { recursive: true, force: true });
  console.log('\n=== Test completed ===');
}

run().catch(async (e) => {
  console.error(e);
  process.exit(1);
});

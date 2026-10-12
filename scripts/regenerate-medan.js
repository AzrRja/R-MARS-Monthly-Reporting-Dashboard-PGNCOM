const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const { DocxTemplateService } = require('../dist/report-generator/docx-template.service');
  const { DocxStructureValidator } = require('../dist/report-generator/validation/docx-structure.validator');
  const { DocxFidelityValidator } = require('../dist/report-generator/validation/docx-fidelity.validator');
  const { Section21Service } = require('../dist/report-generator/section/section-21.service');
  const { Section22Service } = require('../dist/report-generator/section/section-22.service');
  const { Section23Service } = require('../dist/report-generator/section/section-23.service');
  const { Section24Service } = require('../dist/report-generator/section/section-24.service');
  const { Section25Service } = require('../dist/report-generator/section/section-25.service');
  const { Section26Service } = require('../dist/report-generator/section/section-26.service');
  const { Section27Service } = require('../dist/report-generator/section/section-27.service');
  const { ReportAssemblyService } = require('../dist/report-assembly/report-assembly.service');
  const { ReportGeneratorService } = require('../dist/report-generator/report-generator.service');

  const tpl = new DocxTemplateService();
  const structValidator = new DocxStructureValidator(tpl);
  const fidelityValidator = new DocxFidelityValidator();
  const s21 = new Section21Service(tpl);
  const s22 = new Section22Service(tpl);
  const s23 = new Section23Service(tpl);
  const s24 = new Section24Service(tpl);
  const s25 = new Section25Service(tpl);
  const s26 = new Section26Service(tpl);
  const s27 = new Section27Service(tpl);
  const assembly = new ReportAssemblyService(prisma);
  const gen = new ReportGeneratorService(prisma, tpl, structValidator, fidelityValidator, s21, s22, s23, s24, s25, s26, s27, assembly);

  const reportId = 'cmv0erda100517k6kr07zv1h9';
  console.log('Generating DOCX for report:', reportId);
  const result = await gen.generateReportDocx(reportId);
  console.log('Generated outPath:', result.outPath);
  console.log('Generated hash:', result.generatedHash);
  console.log('Validation pre passed:', result.validation.pre.passed);
  console.log('Validation post passed:', result.validation.post.passed);
  console.log('Validation fidelity passed:', result.validation.fidelity.passed);

  await prisma.$disconnect();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

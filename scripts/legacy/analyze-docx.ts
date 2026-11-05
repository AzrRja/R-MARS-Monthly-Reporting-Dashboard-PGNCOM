import { NestFactory } from '@nestjs/core';
import { ReportsModule } from './src/reports/reports.module';
import { AuditService } from './src/audit/audit.service';
import { ReportsService } from './src/reports/reports.service';
import { CreateReportDto } from './src/reports/dto/create-report.dto';
import { AuthActor } from './src/audit/audit-actions';
import { ReportWorkflowService } from './src/reports/report-workflow.service';
import { PrismaService } from './src/prisma/prisma.service';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';

const ACTOR: AuthActor = { userId: 'u-admin-1', role: 'ADMIN', username: 'admin' };

async function run() {
  const app = await NestFactory.createApplicationContext(ReportsModule, { logger: false });
  const prisma = app.get(PrismaService);
  await prisma.$connect();
  
  const auditService = app.get(AuditService);
  const reportsService = app.get(ReportsService);
  const workflow = app.get(ReportWorkflowService);

  const dto: CreateReportDto = {
    region: 'REGION I',
    area: 'LAMPUNG',
    periodStart: '2026-08-21',
    periodEnd: '2026-09-20',
  };
  
  const report = await reportsService.create(dto);
  console.log(`Created report: ${report.id}`);
  
  await reportsService.snapshotReportInternal(report.id);
  console.log(`Snapshotted report: ${report.id}`);
  
  const genResult = await workflow.generateReport(report.id, ACTOR);
  console.log(`Generated report: ${report.id}`);
  
  const { buffer } = await workflow.downloadFile(report.id, genResult.reportFile!.id);
  console.log(`Downloaded DOCX buffer: ${buffer.length} bytes`);
  
  const PizZip = require('pizzip');
  const zip = new PizZip(buffer);
  const docXml = zip.file('word/document.xml')?.asText();
  
  if (!docXml) {
    console.error('ERROR: word/document.xml not found in DOCX');
    process.exit(1);
  }
  
  const doc = new DOMParser().parseFromString(docXml, 'text/xml');
  const dateElements = doc.getElementsByTagName('w:date');
  console.log(`\n=== FOUND ${dateElements.length} w:date ELEMENTS ===\n`);
  
  for (let i = 0; i < dateElements.length; i++) {
    const el = dateElements[i];
    const parent = el.parentElement;
    const sdtParent = parent?.parentElement;
    const tc = sdtParent?.parentElement;
    const tr = tc?.parentElement;
    const tbl = tr?.parentElement;
    
    console.log(`\n=== w:date #${i + 1} ===`);
    console.log('Full w:date element:');
    console.log('  ' + (new XMLSerializer().serializeToString(el)).substring(0, 200));
    console.log('\nw:date attributes:');
    for (let j = 0; j < el.attributes.length; j++) {
      const attr = el.attributes[j];
      console.log(`  ${attr.name}="${attr.value}"`);
    }
    
    if (parent) {
      console.log('\nParent w:sdt context (first 400 chars):');
      const sdtXml = new XMLSerializer().serializeToString(parent);
      console.log('  ' + sdtXml.substring(0, 400) + (sdtXml.length > 400 ? '...' : ''));
      if (parent.attributes.length > 0) {
        console.log('\n  w:sdt attributes:');
        for (let j = 0; j < parent.attributes.length; j++) {
          const attr = parent.attributes[j];
          console.log(`    ${attr.name}="${attr.value}"`);
        }
      }
    }
    
    if (tbl) {
      const tblGrid = tbl.getElementsByTagName('w:tblGrid')[0];
      if (tblGrid) {
        const cols = tblGrid.getElementsByTagName('w:gridCol');
        console.log(`\n  Belongs to table with ${cols.length} grid columns`);
      }
    }
  }
  
  await prisma.$disconnect();
  await app.close();
}

run().catch((e) => {
  console.error('Error:', e);
  process.exit(1);
});

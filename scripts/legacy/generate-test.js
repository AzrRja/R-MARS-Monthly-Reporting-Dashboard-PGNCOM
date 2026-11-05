const { ReportsService } = require('../src/reports/reports.service');
const { AuditService } = require('../src/audit/audit.service');
const { CreateReportDto } = require('../src/reports/dto/create-report.dto');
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
const { PrismaClient } = require('@prisma/client');

class FakeAuditService {
  async record() {}
}

class FakePrisma {
  constructor() {
    this.client = new PrismaClient();
  }
}

async function main() {
  console.log('=== GENERATING EMPTY REPORT ===\n');
  
  try {
    const ACTOR = { userId: 'u-admin-1', role: 'ADMIN', username: 'admin' };
    
    const prisma = new PrismaClient();
    const auditService = new AuditService(prisma);
    const reportsService = new ReportsService(prisma, auditService);
    const tpl = new DocxTemplateService();
    const assembly = new ReportAssemblyService(prisma);
    const gen = new ReportGeneratorService(prisma, tpl, new DocxStructureValidator(), new DocxFidelityValidator(),
      new Section21Service(), new Section22Service(), new Section23Service(), new Section24Service(), 
      new Section25Service(), new Section26Service(), new Section27Service(), assembly);
    const workflow = new ReportWorkflowService(prisma, new ReportValidationService(prisma), assembly, tpl, gen, auditService, new LocalFileStorage());

    const dto = {
      region: 'REGION I',
      area: 'LAMPUNG',
      periodStart: '2026-08-21',
      periodEnd: '2026-09-20',
    };
    
    console.log('1. Creating report...');
    const report = await reportsService.create(dto);
    console.log('   Report created:', report.id);
    
    console.log('\n2. Snapshotting report...');
    await reportsService.snapshotReportInternal(report.id);
    console.log('   Snapshot complete');
    
    console.log('\n3. Generating report...');
    const genResult = await workflow.generateReport(report.id, ACTOR);
    console.log('   Generation result:', genResult.status);
    console.log('   Report file:', genResult.reportFile ? genResult.reportFile.fileName : 'none');
    
    console.log('\n4. Downloading generated file...');
    const downloadResult = await workflow.downloadFile(report.id, genResult.reportFile.id);
    console.log('   File downloaded:', downloadResult.fileName);
    console.log('   File size:', downloadResult.buffer.length, 'bytes');
    
    console.log('\n5. Extracting document.xml...');
    const PizZip = require('pizzip');
    const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');
    const zip = new PizZip(downloadResult.buffer);
    const docXml = zip.file('word/document.xml').asText();
    
    console.log('\n=== INSPECTING GENERATED DOCX XML ===\n');
    
    const checks = [
      { str: '2025-02-20', desc: 'Default date value' },
      { str: 'sharepoint.example.com', desc: 'Sharepoint sample URL' },
      { str: 'example.com/sample_url', desc: 'Sample URL' },
      { str: '0000175', desc: 'Gap subscription number' },
    ];
    
    console.log('Forbidden String Checks:');
    let foundForbidden = false;
    checks.forEach(c => {
      const found = docXml.includes(c.str);
      if (found) foundForbidden = true;
      console.log(`  ${found ? 'FOUND ❌' : 'ABSENT ✓'}: ${c.desc}`);
    });
    
    function findTable(doc, gridCols, expectedRows) {
      const tbls = Array.from(doc.getElementsByTagName('w:tbl'));
      for (const tbl of tbls) {
        const grid = tbl.getElementsByTagName('w:tblGrid')[0];
        if (!grid) continue;
        const cols = grid.getElementsByTagName('w:gridCol');
        if (cols.length !== gridCols) continue;
        
        const rows = Array.from(tbl.childNodes).filter(n => n.nodeName === 'w:tr');
        const count = rows.length || tbl.getElementsByTagName('w:tr').length;
        if (count === expectedRows) return tbl;
      }
      return null;
    }
    
    function getCells(tr) {
      return Array.from(tr.childNodes).filter(n => n.nodeName === 'w:tc' || n.nodeName === 'w:sdt');
    }
    
    const doc = new DOMParser().parseFromString(docXml, 'text/xml');
    
    console.log('\nSection 2.5 (T5) - Corrective Maintenance (11 cols, 12 rows):');
    const t5 = findTable(doc, 11, 12);
    if (t5) {
      const trs = Array.from(t5.childNodes).filter(n => n.nodeName === 'w:tr');
      console.log(`  Found table with ${trs.length} rows`);
      trs.slice(1, 4).forEach((tr, i) => {
        const cells = getCells(tr);
        const txt = cells.map(c => {
          const tc = c.nodeName === 'w:tc' ? c : c.getElementsByTagName('w:tc')[0];
          if (!tc) return '';
          const paras = tc.getElementsByTagName('w:p');
          return Array.from(paras).map(p => Array.from(p.getElementsByTagName('w:t')).map(rt => rt.textContent || '').join('')).join('|');
        }).join(' || ');
        console.log(`  Row ${i+1}: ${txt.substring(0, 100)}`);
      });
    } else {
      console.log('  Table NOT FOUND');
    }
    
    console.log('\nSection 2.6 (T6) - Schedule Realization (10 cols, 14 rows):');
    const t6 = findTable(doc, 10, 14);
    if (t6) {
      const trs = Array.from(t6.childNodes).filter(n => n.nodeName === 'w:tr');
      console.log(`  Found table with ${trs.length} rows`);
      
      const hasHyperlink = t6.getElementsByTagName('w:hyperlink').length > 0;
      console.log(`  Has hyperlinks: ${hasHyperlink}`);
      
      trs.slice(1, 4).forEach((tr, i) => {
        const cells = getCells(tr);
        const txt = cells.map(c => {
          const tc = c.nodeName === 'w:tc' ? c : c.getElementsByTagName('w:tc')[0];
          if (!tc) return '';
          const paras = tc.getElementsByTagName('w:p');
          return Array.from(paras).map(p => Array.from(p.getElementsByTagName('w:t')).map(rt => rt.textContent || '').join('')).join('|');
        }).join(' || ');
        console.log(`  Row ${i+1}: ${txt.substring(0, 100)}`);
      });
    } else {
      console.log('  Table NOT FOUND');
    }
    
    console.log('\nSection 2.7 (T7) - Evidence (5 cols, 14 rows):');
    const t7 = findTable(doc, 5, 14);
    if (t7) {
      const trs = Array.from(t7.childNodes).filter(n => n.nodeName === 'w:tr');
      console.log(`  Found table with ${trs.length} rows`);
      
      trs.slice(1, 4).forEach((tr, i) => {
        const cells = getCells(tr);
        const txt = cells.map(c => {
          const tc = c.nodeName === 'w:tc' ? c : c.getElementsByTagName('w:tc')[0];
          if (!tc) return '';
          const paras = tc.getElementsByTagName('w:p');
          return Array.from(paras).map(p => Array.from(p.getElementsByTagName('w:t')).map(rt => rt.textContent || '').join('')).join('|');
        }).join(' || ');
        console.log(`  Row ${i+1}: ${txt.substring(0, 100)}`);
        
        const drawings = tc ? tc.getElementsByTagName('w:drawing') : [];
        if (drawings.length > 0) {
          console.log(`    Has ${drawings.length} drawing elements`);
        }
      });
    } else {
      console.log('  Table NOT FOUND');
    }
    
    console.log('\n=== SUMMARY ===');
    if (foundForbidden) {
      console.log('FAILED: Forbidden strings found in generated report');
    } else {
      console.log('SUCCESS: No forbidden strings in generated report');
    }
    
    await prisma.$disconnect();
    
  } catch (err) {
    console.error('Error:', err);
  }
}

main();

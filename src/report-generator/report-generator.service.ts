// @ts-nocheck
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DocxTemplateService } from './docx-template.service';
import { DocxStructureValidator } from './validation/docx-structure.validator';
import { DocxFidelityValidator } from './validation/docx-fidelity.validator';
import { Section21Service } from './section/section-21.service';
import { Section22Service } from './section/section-22.service';
import { Section23Service } from './section/section-23.service';
import { Section24Service } from './section/section-24.service';
import { Section25Service } from './section/section-25.service';
import { Section26Service } from './section/section-26.service';
import { Section27Service } from './section/section-27.service';
import { ReportAssemblyService } from '../report-assembly/report-assembly.service';

@Injectable()
export class ReportGeneratorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tpl: DocxTemplateService,
    private readonly structValidator: DocxStructureValidator,
    private readonly fidelityValidator: DocxFidelityValidator,
    private readonly s21: Section21Service,
    private readonly s22: Section22Service,
    private readonly s23: Section23Service,
    private readonly s24: Section24Service,
    private readonly s25: Section25Service,
    private readonly s26: Section26Service,
    private readonly s27: Section27Service,
    private readonly assembly: ReportAssemblyService,
  ) {}

  async generateReportDocx(reportId: string): Promise<{ outPath: string; sourceHash: string; generatedHash: string; reportFileId: string | null; validation: any }> {
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw new BadRequestException('report not found');
    const reportDevices = await this.prisma.reportDevice.findMany({ where: { reportId }, orderBy: { subscribeNumberRaw: 'asc' } });
    if (reportDevices.length === 0) throw new BadRequestException('report has no snapshot devices');

    const assembly = await this.assembly.assemble(reportId);
    if (!assembly.validation.passed) {
      const warns = assembly.validation.checks.filter(c => c.status !== 'PASS').map(c => `${c.id}: ${c.message}`).join('; ');
      throw new BadRequestException(`assembly validation WARN: ${warns}`);
    }

    const { zip, hash: sourceHash } = this.tpl.loadZip();
    const docXmlBefore = this.tpl.getDocXml(zip);
    const docBefore = this.tpl.parseDocXml(docXmlBefore);
    const preValid = this.structValidator.validate(docBefore);
    if (!preValid.passed) throw new BadRequestException('template pre-validation failed: ' + preValid.checks.filter(c => !c.pass).map(c => c.id).join(','));

    const periodLabel = `${report.periodStart.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })} s.d. ${report.periodEnd.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`;
    // T.7 §1: canonical cover from the single report.area — same value used for
    // cover, 2.x titles, filename, and metadata. Never recalculated in generator.
    const title = (report as any).title ?? 'Monthly Report Region 1';
    const areaCode = String(report.area || '').trim();
    const areaDisplay = areaCode ? areaCode.charAt(0).toUpperCase() + areaCode.slice(1).toLowerCase() : areaCode;
    this.tpl.updateCoverParagraphs(docBefore, title, areaDisplay);
    this.tpl.updateSectionAreaHeadings(docBefore, areaCode);
    this.tpl.updatePeriodeParagraph(docBefore, periodLabel);

    const secs = assembly.sections as any;
    this.s21.inject(docBefore, reportDevices as any, secs['2.1_preventive_schedules']?.rows?.map((r: any) => ({
      aliasRaw: r.aliasRaw, plannedCurrent: r.plannedCurrent, realizedCurrent: r.realizedCurrent,
      description: r.description, plannedNext: r.plannedNext,
    })));
    this.s22.inject(docBefore, reportDevices, secs['2.2_call_activities']?.rows?.map((r: any) => ({
      aliasRaw: r.aliasRaw, subscribeNumber: r.subscribeNumber,
      displayValue: r.displayValue ?? r.rawDuration ?? null,
    })), secs['2.2_call_activities']?.totals?.totalRaw ?? null);
    this.s23.inject(docBefore, reportDevices, secs['2.3_device_managements']?.rows?.map((r: any) => ({
      aliasRaw: r.aliasRaw, lastCheckedRaw: r.lastCheckedRaw, batteryLevelRaw: r.batteryLevelRaw,
      wifiCurrentRaw: r.wifiCurrentRaw, wifiPrevRaw: r.wifiPrevRaw, wifiComparisonRaw: r.wifiComparisonRaw,
      gsmCurrentRaw: r.gsmCurrentRaw, gsmPrevRaw: r.gsmPrevRaw, gsmComparisonRaw: r.gsmComparisonRaw,
      gsm80PctRaw: r.gsm80PctRaw,
    })));
    this.s24.inject(docBefore, reportDevices, secs['2.4_preventive_inspections']?.rows?.map((r: any) => ({
      aliasRaw: r.aliasRaw, softwareOs: r.softwareOs, softwareApp: r.softwareApp, hardwareCamera: r.hardwareCamera,
      hardwareLcd: r.hardwareLcd, hardwareNetwork: r.hardwareNetwork, hardwareCharge: r.hardwareCharge,
      systemModulation: r.systemModulation,
    })));
    const s25Rows = secs['2.5_corrective_maintenances']?.rows?.map((r: any) => ({
      date: r.date, alias: r.alias, location: r.location, anomaly: r.anomaly, solution: r.solution, status: r.status,
    }));
    this.s25.inject(docBefore, s25Rows && s25Rows.length > 0 ? s25Rows : []);
    this.s26.inject(docBefore, secs['2.6_schedule_realization']?.sharepoint?.url ?? null, secs['2.6_schedule_realization']?.sharepoint?.displayName ?? null, zip);
    const evRows: { aliasRaw: string; battery: Buffer | null; wlan: Buffer | null; gsm: Buffer | null }[] = [];
    try {
      const evRecs: any[] = await (this.prisma as any).reportEvidence.findMany({ where: { reportId } });
      const { LocalFileStorage } = await import('../storage/file-storage');
      const storage = new LocalFileStorage();
      for (const d of reportDevices as any[]) {
        const slot: { aliasRaw: string; battery: Buffer | null; wlan: Buffer | null; gsm: Buffer | null } = { aliasRaw: d.aliasRaw, battery: null, wlan: null, gsm: null };
        for (const rec of evRecs.filter(e => e.reportDeviceId === d.id)) {
          try {
            const buf = await storage.read(rec.objectKey);
            if (rec.evidenceType === 'BATTERY') slot.battery = buf;
            else if (rec.evidenceType === 'WLAN') slot.wlan = buf;
            else if (rec.evidenceType === 'GSM') slot.gsm = buf;
          } catch { /* missing bytes = cell left as-is */ }
        }
        evRows.push(slot);
      }
    } catch { /* evidence table unavailable = template art preserved */ }
    this.s27.inject(docBefore, reportDevices, evRows, zip);

    this.tpl.cleanPlaceholdersAndTrailingSpacers(docBefore);

    const docXmlAfter = this.tpl.serializeDocXml(docBefore);

    const outDir = path.join(process.cwd(), 'generated');
    fs.mkdirSync(outDir, { recursive: true });
    const safeArea = report.area.replace(/[^A-Za-z0-9]/g, '-');
    const startStr = report.periodStart.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\s+/g, '-');
    const endStr = report.periodEnd.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\s+/g, '-');
    const fname = `R-MARS_REGION-I_${safeArea}_${startStr}_${endStr}_v${report.reportVersion}.docx`;
    const outPath = path.join(outDir, fname);

    zip.file('word/document.xml', docXmlAfter);
    const outBuf = (zip as any).generate({ type: 'nodebuffer' });
    fs.writeFileSync(outPath, outBuf);
    const generatedHash = crypto.createHash('sha256').update(outBuf).digest('hex');

    const zip2 = new (require('pizzip') as any)(outBuf);
    const docXml2 = zip2.file('word/document.xml').asText();
    const doc2 = this.tpl.parseDocXml(docXml2);
    const postValid = this.structValidator.validate(doc2);
    const fidelity = this.fidelityValidator.validate(doc2, sourceHash, generatedHash);

    let reportFileId: string | null = null;
    if (postValid.passed && fidelity.passed) {
      const rf = await this.prisma.reportFile.create({
        data: {
          reportId,
          fileType: 'DOCX',
          fileName: fname,
          objectKey: outPath,
          templateVersion: sourceHash,
          fileSize: outBuf.length,
        },
      });
      reportFileId = rf.id;
    }

    return { outPath, sourceHash, generatedHash, reportFileId, validation: { pre: preValid, post: postValid, fidelity } };
  }
}


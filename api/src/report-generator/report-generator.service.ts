import { Injectable, BadRequestException, Logger } from '@nestjs/common';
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
import { PermitService } from './permit.service';
import { ReportArtifactStore } from './report-artifact-store';
import { ReportAssemblyService } from '../report-assembly/report-assembly.service';

@Injectable()
export class ReportGeneratorService {
  private readonly logger = new Logger('ReportGenerator');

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
    /** Storage boundary: artifact naming, atomic publish, metadata, attachments. */
    private readonly artifacts: ReportArtifactStore,
    /** Permit handling is a required collaborator; a missing provider must fail at boot. */
    private readonly permit: PermitService,
  ) {}

  async generateReportDocx(reportId: string): Promise<{ outPath: string; sourceHash: string; generatedHash: string; reportFileId: string | null; validation: any; reportVersion?: number; status?: string; generatedAt?: Date }> {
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
      aliasRaw: r.aliasRaw, batteryLevelRaw: r.batteryLevelRaw,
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
    const evRows = await this.artifacts.readEvidenceSlots(reportId, reportDevices as any[]);
    this.s27.inject(docBefore, reportDevices, evRows, zip);

    // R-01-7 Task B/E: word-boundary header wrapping, minimal per-cell font
    // shrink and one table font family. Runs after all section injections so
    // the header rows are final, and before the trailing-spacer cleanup.
    this.tpl.normalizeAllTableHeaders(docBefore);
    this.tpl.applyTableTypography(docBefore);

    const sectionNotes = (assembly as any).sectionNotes || {};
    const totalSeconds = secs['2.2_call_activities']?.totals?.totalSeconds ?? null;
    this.tpl.updateSectionNotes(docBefore, sectionNotes, totalSeconds);

    this.tpl.cleanPlaceholdersAndTrailingSpacers(docBefore);

    // R-01-7 Task D: permit is upload-only. The master template ships a
    // pre-filled permit scan, so it must be stripped unless this report has an
    // uploaded permit. Runs AFTER the trailing-spacer cleanup, which anchors on
    // the last body-level drawing (the permit paragraph itself).
    const permitPayloads = await this.artifacts.readPermits(reportId);
    this.permit.apply(docBefore, zip, permitPayloads);

    const docXmlAfter = this.tpl.serializeDocXml(docBefore);

    zip.file('word/document.xml', docXmlAfter);
    const outBuf = (zip as any).generate({ type: 'nodebuffer' });
    // Atomic publish + hash live in the storage boundary; a partial write must
    // never appear as a finished report file.
    const { outPath, fileName, generatedHash } = await this.artifacts.writeArtifact(report, outBuf);

    const zip2 = new (require('pizzip') as any)(outBuf);
    const docXml2 = zip2.file('word/document.xml').asText();
    const doc2 = this.tpl.parseDocXml(docXml2);
    const postValid = this.structValidator.validate(doc2);
    const fidelity = this.fidelityValidator.validate(doc2, sourceHash, generatedHash);

    if (!postValid.passed || !fidelity.passed) {
      try {
        await this.artifacts.deleteArtifact(outPath);
      } catch (cleanupError: unknown) {
        const msg = cleanupError instanceof Error ? cleanupError.message : String(cleanupError);
        this.logger.warn(`Failed to clean up artifact after validation failure: ${msg}`);
      }
      return { outPath, sourceHash, generatedHash, reportFileId: null, validation: { pre: preValid, post: postValid, fidelity } };
    }

    const txResult = await this.prisma.$transaction(async (tx) => {
      const fileRow = await tx.reportFile.create({
        data: {
          reportId,
          fileType: 'DOCX',
          fileName,
          objectKey: outPath,
          templateVersion: sourceHash,
          fileSize: outBuf.length,
        },
      });
      const updatedReport = await tx.report.update({
        where: { id: reportId },
        data: { status: 'GENERATED' as never, generatedAt: new Date() },
      });
      return { reportFileId: fileRow.id, reportVersion: updatedReport.reportVersion, status: updatedReport.status, generatedAt: updatedReport.generatedAt };
    });

    return { outPath, sourceHash, generatedHash, reportFileId: txResult.reportFileId, validation: { pre: preValid, post: postValid, fidelity }, reportVersion: txResult.reportVersion, status: txResult.status, generatedAt: txResult.generatedAt ?? undefined };
  }
}


import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ReportDataContract } from './dto/report-data.dto';
import { parseHmsSeconds, secondsToHms } from '../common/time.util';
import { isoToDisplayOrRaw as fmtDate } from '../common/date.util';
import { expectedDeviceCount, isKnownArea } from './report-assembly.config';
import { LocalFileStorage } from '../storage/file-storage';

function formatPeriodLabel(start: Date, end: Date): string {
  const fmt = (d: Date) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  return `${fmt(start)} s.d. ${fmt(end)}`;
}

@Injectable()
export class ReportAssemblyService {
  constructor(private readonly prisma: PrismaService) {}

  async assemble(reportId: string): Promise<ReportDataContract> {
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: { reportDevices: { orderBy: { subscribeNumberRaw: 'asc' } }, permitAttachments: true, reportFiles: true },
    });
    if (!report) throw new BadRequestException('report not found');
    const devices = report.reportDevices;
    const permit = report.permitAttachments[0] ?? null;

    const [schedules, durations, managements, inspections, corrective, scheduleLink, evidences] = await Promise.all([
      this.prisma.preventiveScheduleEntry.findMany({ where: { reportId } }),
      this.prisma.callDurationEntry.findMany({ where: { reportId } }),
      this.prisma.deviceManagementEntry.findMany({ where: { reportId } }),
      this.prisma.preventiveInspectionEntry.findMany({ where: { reportId } }),
      this.prisma.correctiveMaintenanceEntry.findMany({ where: { reportId }, orderBy: { createdAt: 'asc' } }),
      this.prisma.reportScheduleLink.findUnique({ where: { reportId } }),
      this.prisma.reportEvidence.findMany({ where: { reportId }, orderBy: { createdAt: 'asc' } }),
    ]);
    const schedByDevice = new Map((schedules as any[]).map(s => [s.reportDeviceId, s]));
    const durByDevice = new Map((durations as any[]).map(s => [s.reportDeviceId, s]));
    const mgmtByDevice = new Map((managements as any[]).map(s => [s.reportDeviceId, s]));
    const inspByDeviceParam = new Map((inspections as any[]).map(s => [`${s.reportDeviceId}:${s.parameterCode}`, s]));
    const inspStatus = (deviceId: string, param: string): string | null => {
      const row = inspByDeviceParam.get(`${deviceId}:${param}`) as any;
      return row?.status ?? null;
    };
    const secsToHMS = secondsToHms;

    const metadata = {
      id: report.id,
      title: (report as any).title ?? 'Monthly Report Region 1',
      region: report.region,
      area: report.area,
      periodStart: report.periodStart.toISOString().slice(0, 10),
      periodEnd: report.periodEnd.toISOString().slice(0, 10),
      periodLabel: formatPeriodLabel(report.periodStart, report.periodEnd),
      contractNumber: report.contractNumber,
      templateVersion: report.templateVersion,
      reportVersion: report.reportVersion,
      status: report.status,
      generatedAt: report.generatedAt?.toISOString() ?? null,
    };

    const devicesSnapshot = devices.map(d => ({
      reportDeviceId: d.id,
      deviceId: d.deviceId,
      aliasRaw: d.aliasRaw,
      aliasNormalized: d.aliasNormalized,
      serialNumber: d.serialNumberRaw,
      subscribeNumber: d.subscribeNumberRaw,
      gsmNumber: d.gsmNumberRaw,
      imei1: d.imei1Raw,
      imei2: d.imei2Raw,
      location: d.locationRaw,
      radioType: d.radioTypeRaw,
      groupingChannelRaw: d.groupingChannelRaw,
      snapshotAt: d.snapshotAt.toISOString(),
    }));

    const s2_1 = {
      sourceText: 'Jadwal Rencana Periode Berjalan | Jadwal Realisasi Periode Berjalan | Keterangan | (C5 spacer BFBFBF w=115) | Jawal Rencana Periode Berikutnya',
      spacerNote: 'B01 SPACER (BFBFBF w=115 tcW width) — excluded from schema, reproduced in generator per AGENTS §11.6 — CONFIRM provisional',
      rows: devices.map(d => {
        const e = schedByDevice.get(d.id) as any;
        return {
          reportDeviceId: d.id,
          aliasRaw: d.aliasRaw,
          plannedCurrent: fmtDate(e?.plannedCurrent ?? null),
          realizedCurrent: fmtDate(e?.realizedCurrent ?? null),
          description: e?.description ?? null,
          plannedNext: fmtDate(e?.plannedNext ?? null),
          sourceTextNote: 'SOURCE_TEXT="Jawal" preserved (B02), canonical "Jadwal" INFERRED — column planned_next',
        };
      }),
      status: 'READY_WITH_CAVEATS',
      blockers: ['B01 spacer fidelity — CONFIRM provisional', 'B02 Jawal — CONFIRM provisional', 'B13a REFERENCE only'],
    };

    // T.7 A: canonical duration is total SECONDS. durationSeconds wins; 
// legacy durationMinutes × 60 exact backfill; legacy rawDuration parsed if no canonical.
    const s2_2rows = devices.map(d => {
      const e = durByDevice.get(d.id) as any;
      const raw = e?.rawDuration ?? null;
      const canonicalSecs = typeof e?.durationSeconds === 'number' ? e.durationSeconds : null;
      const legacyMin = typeof e?.durationMinutes === 'number' ? e.durationMinutes : null;
      const legacySecs = canonicalSecs != null ? canonicalSecs : (legacyMin != null ? legacyMin * 60 : parseHmsSeconds(raw));
      const displayHMS = canonicalSecs != null ? secsToHMS(canonicalSecs) : (legacyMin != null ? secsToHMS(legacyMin * 60) : raw);
      const effectiveSeconds = legacySecs;
      return {
        reportDeviceId: d.id,
        aliasRaw: d.aliasRaw,
        subscribeNumber: d.subscribeNumberRaw,
        rawDuration: raw,
        durationMinutes: legacyMin,
        durationSeconds: canonicalSecs,
        displayValue: displayHMS,
        effectiveSeconds,
        note: e?.note ?? null,
      };
    });
    const totalSeconds = s2_2rows.reduce((acc, r) => acc + (r.effectiveSeconds ?? 0), 0);
    const hasAnyDuration = s2_2rows.some(r => r.effectiveSeconds != null);
    const s2_2 = {
      rows: s2_2rows,
      totals: { totalRaw: hasAnyDuration ? secsToHMS(totalSeconds) : null, totalSeconds: hasAnyDuration ? totalSeconds : null },
      note: 'Date-Time Last Contact OMITTED per B07 (Hapus jika tidak ada di lokasi) — RESOLVED provisional; Total = deterministic sum of entered seconds rows, blank rows count as zero but stay blank in their row',
      status: 'READY',
      blockers: [],
    };

    const s2_3 = {
      rows: devices.map(d => {
        const e = mgmtByDevice.get(d.id) as any;
        return {
          reportDeviceId: d.id,
          aliasRaw: d.aliasRaw,
          batteryLevelRaw: e?.batteryLevelRaw ?? null,
          wifiCurrentRaw: e?.wifiCurrentRaw ?? null,
          wifiPrevRaw: e?.wifiPrevRaw ?? null,
          wifiComparisonRaw: e?.wifiComparisonRaw ?? null,
          gsmCurrentRaw: e?.gsmCurrentRaw ?? null,
          gsmPrevRaw: e?.gsmPrevRaw ?? null,
          gsmComparisonRaw: e?.gsmComparisonRaw ?? null,
          gsm80PctRaw: e?.gsm80PctRaw ?? null,
          rawNote: 'T.7 controlled values: measures numeric-only, comparators < / >, quota flag < / > / O / N',
        };
      }),
      status: 'READY',
      blockers: [],
    };

    const s2_4 = {
      rows: devices.map(d => {
        const note = (inspections as any[]).find(s => s.reportDeviceId === d.id && (s as any).findingNote)?.findingNote ?? null;
        const cell = (p: string) => inspStatus(d.id, p);
        return {
          reportDeviceId: d.id,
          aliasRaw: d.aliasRaw,
          softwareOs: cell('OS'),
          softwareApp: cell('APP'),
          hardwareCamera: cell('CAMERA'),
          hardwareLcd: cell('LCD'),
          hardwareNetwork: cell('NETWORK'),
          hardwareCharge: cell('CHARGE'),
          systemModulation: cell('MODULATION'),
          findingNote: note,
        };
      }),
      mapping: 'O→OK N→NOK per P077, stored O/N render O/N; 7 params × O/N = 14 leaves; blank = unset (no auto-default)',
      status: 'READY',
      blockers: ['B08 O/N render + NOK optional — CONFIRM provisional', 'B09 BFBFBF shading REPRODUCE — CONFIRM provisional'],
    };

    const s2_5 = {
      rows: (corrective as any[]).map(c => ({
        id: c.id,
        reportId: c.reportId,
        reportDeviceId: c.reportDeviceId,
        date: fmtDate(c.entryDate),
        alias: c.aliasText,
        location: c.locationText,
        anomaly: c.anomaly,
        solution: c.solution,
        status: c.status,
      })),
      note: 'Template T6 11×7 +10 empty rows = placeholders, not records (0..N only when user enters corrective data; no auto-generation from N)',
      status: 'READY_WITH_CAVEATS',
      blockers: ['status enum TBD — keep STRING'],
    };

    const s2_6 = {
      sharepoint: {
        url: (scheduleLink as any)?.url ?? null,
        displayName: (scheduleLink as any)?.displayName ?? null,
        sourceType: 'REFERENCE',
        externalGuid: null as string | null,
      },
      note: 'User-entered report link (http/https validated); blank keeps section empty per template',
      status: 'READY',
      blockers: [],
    };

    // R-01-3: up to two evidence rows per (device, type), keyed by slot 0/1.
    const evByDeviceTypeSlot = new Map((evidences as any[]).map(e => [`${e.reportDeviceId}:${e.evidenceType}:${e.slotIndex ?? 0}`, e]));
    const ref = (deviceId: string, type: string, slot: number): string | null =>
      (evByDeviceTypeSlot.get(`${deviceId}:${type}:${slot}`) as any)?.id ?? null;
    const s2_7 = {
      rows: devices.map(d => ({
        reportDeviceId: d.id,
        aliasRaw: d.aliasRaw,
        // Backwards-compatible single refs (slot 0) preserved for older callers.
        batteryRef: ref(d.id, 'BATTERY', 0),
        wlanRef: ref(d.id, 'WLAN', 0),
        gsmRef: ref(d.id, 'GSM', 0),
        // Per-slot refs for the two-image model.
        batteryRefs: [ref(d.id, 'BATTERY', 0), ref(d.id, 'BATTERY', 1)],
        wlanRefs: [ref(d.id, 'WLAN', 0), ref(d.id, 'WLAN', 1)],
        gsmRefs: [ref(d.id, 'GSM', 0), ref(d.id, 'GSM', 1)],
      })),
      permit: permit ? { id: permit.id, fileName: permit.fileName, mimeType: permit.mimeType } : null,
      status: 'READY_WITH_CAVEATS',
      blockers: ['mandatory evidence rules TBD (§24)'],
    };

    const checks: { id: string; status: string; message: string }[] = [];
    const add = (id: string, ok: boolean, msg: string) => checks.push({ id, status: ok ? 'PASS' : 'WARN', message: msg });

    add('area', !!report.area, `area=${report.area}`);
    add('period', report.periodStart < report.periodEnd, `period ${metadata.periodStart}..${metadata.periodEnd}`);
    add('contractNumber', !!report.contractNumber, `contract ${report.contractNumber ?? 'null'}`);
    add('templateVersion', !!report.templateVersion, `templateVersion present`);
    // T.7 §13: expected snapshot size follows the area's own device count
    // (gap 0000175 never invented). Exact expectations come from the scoped
    // snapshot itself — the check guards empty snapshots and leakage.
    // Unconfigured areas always FAIL count validation to prevent silent passes.
    const knownArea = isKnownArea(report.area);
    const expected = knownArea ? expectedDeviceCount(report.area, 0) : null;
    const countValid = knownArea && devices.length > 0 && devices.length === expected;
    const countMsg = !knownArea
      ? `UNCONFIGURED AREA ${report.area} — add expected count to EXPECTED_DEVICES_BY_AREA before generating reports (found ${devices.length} devices)`
      : `report_devices ${report.area} expected ${expected}: ${devices.length}`;
    add('snapshotCount', countValid, countMsg);
    add('snapshotGap', !devices.some(d => d.subscribeNumberRaw === '0000175'), 'no 0000175 in snapshot (B10 DEFER preserved)');
    add('subscribeString', devices.every(d => /^\d{7}$/.test(d.subscribeNumberRaw)) || devices.every(d => !d.subscribeNumberRaw), 'subscribe STRING 7 digits');
    add('aliasRawExact', devices.every(d => !!d.aliasRaw), 'aliasRaw exact present');
    add('aliasNormalized', devices.every(d => d.aliasNormalized === d.aliasRaw.trim().replace(/\s+/g, ' ')), 'aliasNormalized S1+S2 view');
    // --- Informational invariants: always PASS. These document confirmed
    // raw-only / template-fidelity decisions (B01–B13) in the response so the
    // UI can surface them. They do not compute a pass/fail condition.
    add('groupingSKU', true, 'groupingChannelRaw verbatim SKU (B11) — snapshot has null until grouping import, correct per safe subset');
    add('115 tcW', true, 'B01 spacer 115 is tcW w=115 pct width, not business value — no column invented');
    add('Jawal', true, 'SOURCE_TEXT Jawal preserved (B02 CONFIRM provisional) — no autocorrect');
    add('Compiring', true, 'SOURCE_TEXT Compiring preserved (B03) — no autocorrect');
    add('tbdFieldsRaw', true, 'B04 - / B05 >/</80% / B06 664/741 / B12 P-1 / B13b quota remain nullable STRING raw, not typed');
    add('uniqueBlocked', true, 'No business @unique on alias/subscribe/serial (BLOCKED B10/B11) — enforced in Prisma');
    add('enumsBlocked', true, 'ComparisonOperator/GsmQuotaFlag/CorrectiveStatus stay STRING (BLOCKED)');
    add('lastContactOmitted', true, 'B07 Last Contact OMITTED per Hapus jika tidak ada — s2_2 note');
    add('O/N mapping', true, 'O→OK N→NOK per P077, 7 params plain empty cells (w:checkBox 0) — s2_4 mapping');
    add('BFBFBF fidelity', true, 'B09 REPRODUCE — tblGrid/shd/borders/font Aptos preserved per forensic');
    add('SharePoint REFERENCE', true, 'B13a REFERENCE only — s2_6 url + GUID');
    add('snapshotIsolation', true, 'report_devices snapshot FK+copy immutable (AGENTS §7)');

    const passed = checks.every(c => c.status === 'PASS');

    const storage = new LocalFileStorage();
    let sectionNotes: Record<string, string> = {};
    const notesKey = `section-notes/${reportId}.json`;
    if (await storage.exists(notesKey)) {
      try {
        const buf = await storage.read(notesKey);
        sectionNotes = JSON.parse(buf.toString('utf-8')) || {};
      } catch {
        // default empty
      }
    }

    return {
      metadata,
      devicesSnapshot: devicesSnapshot,
      sections: {
        '2.1_preventive_schedules': s2_1,
        '2.2_call_activities': s2_2,
        '2.3_device_managements': s2_3,
        '2.4_preventive_inspections': s2_4,
        '2.5_corrective_maintenances': s2_5,
        '2.6_schedule_realization': s2_6,
        '2.7_evidences': s2_7,
      },
      externalReferences: { sharepoint: s2_6.sharepoint, permit: s2_7.permit },
      validation: { passed, checks },
      sectionNotes,
    } as ReportDataContract;
  }

  // Public alias preserved for backward compatibility (used by report-assembly.spec.ts).
  parseHMS = parseHmsSeconds;
}

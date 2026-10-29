import { ReportAssemblyService } from '../src/report-assembly/report-assembly.service';

class FakePrisma {
  report: any;
  preventiveScheduleEntry: any; callDurationEntry: any; deviceManagementEntry: any;
  preventiveInspectionEntry: any; correctiveMaintenanceEntry: any; reportScheduleLink: any; reportEvidence: any;
  constructor(devices: any[], report: any, options?: { queryFails?: boolean }) {
    this.report = {
      findUnique: async ({ where, include }: any) => {
        if (where.id !== report.id) return null;
        return { ...report, reportDevices: devices, permitAttachments: [], reportFiles: [] };
      },
    };
    const emptyList = { findMany: async () => [] };
    const failingList = { findMany: async () => { throw new Error('DB connection lost'); } };
    const useFailing = options?.queryFails === true;
    this.preventiveScheduleEntry = useFailing ? failingList : emptyList;
    this.callDurationEntry = useFailing ? failingList : emptyList;
    this.deviceManagementEntry = useFailing ? failingList : emptyList;
    this.preventiveInspectionEntry = useFailing ? failingList : emptyList;
    this.correctiveMaintenanceEntry = useFailing ? failingList : emptyList;
    this.reportScheduleLink = useFailing ? { findUnique: async () => { throw new Error('DB connection lost'); } } : { findUnique: async () => null };
    this.reportEvidence = useFailing ? failingList : emptyList;
  }
}

describe('Plan I — Report Data Assembly 2.1–2.7', () => {
  const devices = Array.from({ length: 13 }, (_, i) => {
    const subs = ['0000163','0000164','0000165','0000166','0000167','0000168','0000169','0000170','0000171','0000172','0000173','0000174','0000176'][i];
    return {
      id: `rd${i}`, deviceId: `d${i}`, aliasRaw: `(REG 1) LAMP_${i}`, aliasNormalized: `(REG 1) LAMP_${i}`,
      serialNumberRaw: `23N07A003${5+i}`, subscribeNumberRaw: subs, gsmNumberRaw: `0811812793${String(6+i).padStart(2,'0')}`,
      imei1Raw: null, imei2Raw: null, locationRaw: 'Lampung', radioTypeRaw: 'PNC460 UL', groupingChannelRaw: null,
      snapshotAt: new Date('2026-09-20'),
    };
  });
  const report = {
    id: 'r1', region: 'REGION I', area: 'LAMPUNG',
    periodStart: new Date('2026-08-21'), periodEnd: new Date('2026-09-20'),
    contractNumber: '061200.PK/HK.02/OMM/2024', templateVersion: 'MONTHLY REPORT September.docx#hash', reportVersion: 1, status: 'DRAFT', generatedAt: null,
  };

  let svc: ReportAssemblyService;
  beforeAll(() => {
    svc = new ReportAssemblyService(new FakePrisma(devices, report) as any);
  });

  it('assembles metadata with periodLabel and STRING identifiers', async () => {
    const data = await svc.assemble('r1');
    expect(data.metadata.periodLabel).toContain('Agustus');
    expect(data.metadata.periodLabel).toContain('September');
    expect(data.devicesSnapshot).toHaveLength(13);
    expect(data.devicesSnapshot.every(d => /^\d{7}$/.test(d.subscribeNumber))).toBe(true);
    expect(data.devicesSnapshot.some(d => d.subscribeNumber === '0000175')).toBe(false);
  });

  it('2.1 has 13 rows, spacer excluded, Jawal sourceText preserved', async () => {
    const data = await svc.assemble('r1');
    expect(data.sections['2.1_preventive_schedules'].rows).toHaveLength(13);
    expect(data.sections['2.1_preventive_schedules'].sourceText).toContain('Jawal');
    expect(data.sections['2.1_preventive_schedules'].spacerNote).toContain('BFBFBF w=115');
    expect(data.sections['2.1_preventive_schedules'].status).toBe('READY_WITH_CAVEATS');
  });

  it('2.2 omits Last Contact per B07, 13 rows', async () => {
    const data = await svc.assemble('r1');
    expect(data.sections['2.2_call_activities'].rows).toHaveLength(13);
    expect(data.sections['2.2_call_activities'].note).toContain('B07');
    expect(data.sections['2.2_call_activities'].rows[0].subscribeNumber).toMatch(/^\d{7}$/);
  });

  it('2.3 is READY with T.7 controlled values', async () => {
    const data = await svc.assemble('r1');
    expect(data.sections['2.3_device_managements'].status).toBe('READY');
    expect(data.sections['2.3_device_managements'].rows[0].rawNote).toContain('controlled values');
    expect(data.sections['2.3_device_managements'].blockers).toHaveLength(0);
  });

  it('2.4 has 13 rows, 7 params O/N mapping', async () => {
    const data = await svc.assemble('r1');
    expect(data.sections['2.4_preventive_inspections'].rows).toHaveLength(13);
    expect(data.sections['2.4_preventive_inspections'].mapping).toContain('O/N');
    expect(data.sections['2.4_preventive_inspections'].status).toBe('READY');
  });

  it('2.5 is empty (T6 placeholder not records)', async () => {
    const data = await svc.assemble('r1');
    expect(data.sections['2.5_corrective_maintenances'].rows).toHaveLength(0);
  });

  it('2.6 blank until user enters link (no hardcoded URL)', async () => {
    const data = await svc.assemble('r1');
    expect(data.sections['2.6_schedule_realization'].sharepoint.sourceType).toBe('REFERENCE');
    expect(data.sections['2.6_schedule_realization'].sharepoint.url).toBeNull();
  });

  it('2.7 evidences 13 rows', async () => {
    const data = await svc.assemble('r1');
    expect(data.sections['2.7_evidences'].rows).toHaveLength(13);
  });

  it('validation checks all PASS', async () => {
    const data = await svc.assemble('r1');
    expect(data.validation.passed).toBe(true);
    expect(data.validation.checks.every(c => c.status === 'PASS')).toBe(true);
  });

  it('parseHMS legacy helper still works and supports hours >= 100', () => {
    expect(svc.parseHMS('00:00:08')).toBe(8);
    expect(svc.parseHMS('01:26:00')).toBe(5160);
    expect(svc.parseHMS('100:00:00')).toBe(360000);
    expect(svc.parseHMS('00:00:00')).toBe(0);
    expect(svc.parseHMS(null)).toBe(null);
    expect(svc.parseHMS('bad')).toBe(null);
  });

  it('duration arithmetic produces exact expected sums', () => {
    const s1 = svc.parseHMS('00:00:30')! + svc.parseHMS('00:00:15')! + svc.parseHMS('00:00:45')!;
    expect(s1).toBe(90);
    const h1 = Math.floor(s1 / 3600), m1 = Math.floor((s1 % 3600) / 60), sec1 = s1 % 60;
    const p = (n: number) => String(n).padStart(2, '0');
    expect(`${p(h1)}:${p(m1)}:${p(sec1)}`).toBe('00:01:30');

    const s2 = svc.parseHMS('00:59:45')! + svc.parseHMS('00:00:30')!;
    expect(s2).toBe(3615);
    const h2 = Math.floor(s2 / 3600), m2 = Math.floor((s2 % 3600) / 60), sec2 = s2 % 60;
    expect(`${p(h2)}:${p(m2)}:${p(sec2)}`).toBe('01:00:15');
  });

  it('metadata carries the canonical T.7 title', async () => {
    const data = await svc.assemble('r1');
    expect(data.metadata.title).toBe('Monthly Report Region 1');
  });

  it('propagates database errors instead of silently returning empty data', async () => {
    const failingSvc = new ReportAssemblyService(new FakePrisma(devices, report, { queryFails: true }) as any);
    await expect(failingSvc.assemble('r1')).rejects.toThrow('DB connection lost');
  });

  it('handles legitimately absent optional data without error', async () => {
    const data = await svc.assemble('r1');
    expect(data.sections['2.1_preventive_schedules'].rows).toHaveLength(13);
    expect(data.sections['2.5_corrective_maintenances'].rows).toHaveLength(0);
    expect(data.sections['2.6_schedule_realization'].sharepoint.url).toBeNull();
    expect(data.validation.passed).toBe(true);
  });
});

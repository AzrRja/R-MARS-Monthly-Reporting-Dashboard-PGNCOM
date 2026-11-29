// Report Data Contract — matches FINAL_DOMAIN_CONTRACT + REPORT_DATA_CONTRACT
// Source: FINAL_DATA_DICTIONARY, FINAL_DOMAIN_CONTRACT, FIELD_MAPPING_2.1-2.4, FORENSIC_REPORT (8 tables)
// T.7: 2.3 is controlled values (measures numeric-only, comparators < / >,
// quota flag < / > / O / N). B10 0000175 gap + B11 SKU raw preserved.

export type ReportMetadata = {
  id: string;
  title: string;
  region: string;
  area: string;
  periodStart: string;
  periodEnd: string;
  periodLabel: string;
  contractNumber: string | null;
  templateVersion: string;
  reportVersion: number;
  status: string;
  generatedAt: string | null;
};

export type DeviceSnapshot = {
  reportDeviceId: string;
  deviceId: string;
  aliasRaw: string;
  aliasNormalized: string | null;
  serialNumber: string;
  subscribeNumber: string;
  gsmNumber: string | null;
  imei1: string | null;
  imei2: string | null;
  location: string;
  radioType: string;
  groupingChannelRaw: string | null;
  snapshotAt: string;
};

export type PreventiveScheduleRow = {
  reportDeviceId: string;
  aliasRaw: string;
  plannedCurrent: string | null;
  realizedCurrent: string | null;
  description: string | null;
  plannedNext: string | null;
  sourceTextNote: string;
};

export type CallActivityRow = {
  reportDeviceId: string;
  aliasRaw: string;
  subscribeNumber: string;
  rawDuration: string | null;
  durationMinutes: number | null;
  durationSeconds: number | null;
  displayValue: string | null; // HH:MM:SS
  effectiveSeconds: number | null;
  note: string | null;
};

export type DeviceManagementRow = {
  reportDeviceId: string;
  aliasRaw: string;
  batteryLevelRaw: string | null;
  wifiCurrentRaw: string | null;
  wifiPrevRaw: string | null;
  wifiComparisonRaw: string | null;
  gsmCurrentRaw: string | null;
  gsmPrevRaw: string | null;
  gsmComparisonRaw: string | null;
  gsm80PctRaw: string | null;
  rawNote: string;
};

export type PreventiveInspectionRow = {
  reportDeviceId: string;
  aliasRaw: string;
  softwareOs: string | null;
  softwareApp: string | null;
  hardwareCamera: string | null;
  hardwareLcd: string | null;
  hardwareNetwork: string | null;
  hardwareCharge: string | null;
  systemModulation: string | null;
  findingNote: string | null;
};

export type CorrectiveRow = {
  id: string;
  reportId: string;
  reportDeviceId: string | null;
  date: string | null;
  alias: string | null;
  location: string | null;
  anomaly: string | null;
  solution: string | null;
  status: string | null;
};

export type EvidenceRow = {
  reportDeviceId: string;
  aliasRaw: string;
  batteryRef: string | null;
  wlanRef: string | null;
  gsmRef: string | null;
  batteryRefs: (string | null)[];
  wlanRefs: (string | null)[];
  gsmRefs: (string | null)[];
};

export type ExternalReferences = {
  sharepoint: { url: string | null; displayName: string | null; sourceType: string; externalGuid: string | null };
  permit: { id: string; fileName: string; mimeType: string } | null;
};

export type ReportDataContract = {
  metadata: ReportMetadata;
  devicesSnapshot: DeviceSnapshot[];
  sections: {
    '2.1_preventive_schedules': { sourceText: string; spacerNote: string; rows: PreventiveScheduleRow[]; status: string; blockers: string[] };
    '2.2_call_activities': { rows: CallActivityRow[]; totals: { totalRaw: string | null; totalSeconds: number | null }; note: string; status: string; blockers: string[] };
    '2.3_device_managements': { rows: DeviceManagementRow[]; status: string; blockers: string[] };
    '2.4_preventive_inspections': { rows: PreventiveInspectionRow[]; mapping: string; status: string; blockers: string[] };
    '2.5_corrective_maintenances': { rows: CorrectiveRow[]; note: string; status: string; blockers: string[] };
    '2.6_schedule_realization': { sharepoint: ExternalReferences['sharepoint']; note: string; status: string; blockers: string[] };
    '2.7_evidences': { rows: EvidenceRow[]; permit: ExternalReferences['permit']; status: string; blockers: string[] };
  };
  externalReferences: ExternalReferences;
  validation: { passed: boolean; checks: { id: string; status: string; message: string }[] };
  sectionNotes?: Record<string, string>;
};

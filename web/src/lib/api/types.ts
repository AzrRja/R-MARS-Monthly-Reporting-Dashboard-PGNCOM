export type ReportStatus = "DRAFT" | "REVIEW" | "GENERATED" | "ARCHIVED" | "VALIDATING" | "GENERATING" | "READY" | "VALIDATION_FAILED" | "GENERATION_FAILED";

export type Report = {
  id: string;
  title?: string | null;
  region: string;
  area: string;
  periodStart: string;
  periodEnd: string;
  contractNumber: string | null;
  templateVersion: string;
  reportVersion: number;
  status: ReportStatus | string;
  generatedAt: string | null;
  createdAt: string;
  updatedAt: string;
  reportFiles?: ReportFile[];
};

export type ReportDevice = {
  id: string;
  reportId: string;
  deviceId: string;
  aliasRaw: string;
  aliasNormalized: string | null;
  serialNumberRaw: string;
  subscribeNumberRaw: string;
  gsmNumberRaw: string | null;
  imei1Raw: string | null;
  imei2Raw: string | null;
  locationRaw: string;
  radioTypeRaw: string;
  groupingChannelRaw: string | null;
  snapshotAt: string;
};

export type DeviceCondition = "BELUM_DIPERIKSA" | "BAIK" | "KURANG_BAIK" | "MAINTENANCE" | "SEDANG_DIPERBAIKI";

export type Device = {
  id: string;
  aliasRaw: string;
  aliasNormalized: string | null;
  location: string;
  radioType: string;
  serialNumber: string;
  subscribeNumber: string;
  gsmNumber: string | null;
  imei1: string | null;
  imei2: string | null;
  condition: DeviceCondition;
  maintenanceNotes: string | null;
  lastConditionUpdatedAt: string | null;
  lastConditionUpdatedBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DeviceConditionHistoryEntry = {
  id: string;
  deviceId: string;
  previousCondition: DeviceCondition | null;
  newCondition: DeviceCondition;
  note: string | null;
  changedBy: string;
  changedAt: string;
};

export type ImportLog = {
  id: string;
  reportId: string | null;
  sourceName: string;
  sourceType: string;
  fileName: string | null;
  fileHash: string | null;
  status: string;
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
  createdAt: string;
  conflictRecords?: ConflictRecord[];
};

export type ConflictRecord = {
  id: string;
  importLogId: string;
  fieldName: string;
  sourceValue: string;
  existingValue: string | null;
  sourceName: string | null;
  normalizedMatch: string | null;
  resolution: "UNRESOLVED" | "RESOLVED" | "REVIEWED";
  resolutionType: "KEEP_EXISTING" | "ACCEPT_SOURCE" | "MARK_AS_REVIEWED" | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  createdAt: string;
};

export type AuditLog = {
  id: string;
  actorUserId: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
};

export type ReportFile = {
  id: string;
  reportId: string;
  fileType: string;
  fileName: string;
  templateVersion: string;
  fileSize: number | null;
  createdAt: string;
};

export type PermitAttachment = {
  id: string;
  reportId: string;
  fileName: string;
  mimeType: string;
  fileSize: number | null;
  uploadedBy: string | null;
  createdAt: string;
};

export type ValidateReportResponse = {
  reportId: string;
  passed: boolean;
  overallStatus: string;
  sections: { section: string; status: string; blockers: string[]; warnings: string[] }[];
  checks: { id: string; status: string; message: string }[];
  validatedAt: string;
};

export type GenerateReportResponse = {
  reportId: string;
  status: string;
  reused: boolean;
  reportFile: ReportFile | null;
  sourceHash: string;
  generatedHash: string | null;
  validation: { pre: unknown; post: unknown; fidelity: unknown };
  reportVersion: number;
};

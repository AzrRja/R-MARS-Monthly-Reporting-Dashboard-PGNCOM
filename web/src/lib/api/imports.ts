import { apiFetch, API_BASE, toApiError, apiDownload } from "./client";
import type { ImportLog, ConflictRecord, ReportFile, AuditLog, PermitAttachment } from "./types";

export type DevicesPreview = {
  importId: string | null;
  sourceFileName: string;
  sourceFormat?: "CSV" | "XLSX";
  sourceType?: string;
  fileHash: string;
  rowCount: number;
  columns: string[];
  previewRows: { lineNo: number; raw: Record<string, string>; valid: boolean; errors: string[]; duplicateInFile: boolean; duplicateInDb: boolean }[];
  validation: { schemaValid: boolean; validRows: number; invalidRows: number; duplicateInFile: number; duplicateInDb: number; readyToImport: boolean; schema: { missingColumns: string[]; duplicateColumns: string[]; unexpectedColumns: string[]; errors: string[] } };
  conflicts: { code: string; class: string; fieldName: string; existingValue: string | null; incomingValue: string | null; severity: string; lineNo: number }[];
  domainNotes: string[];
};

export type DevicesImportResult = {
  importId: string;
  reused: boolean;
  status: string;
  inserted: number;
  skipped: number;
  failed: number;
  conflicts: number;
  sourceHash: string;
};

async function uploadDeviceFile<T>(path: string, file: File, importId?: string): Promise<T> {
  const form = new FormData();
  form.append("file", file);
  const url = `${API_BASE.replace(/\/$/, "")}${path}${importId ? `?importId=${encodeURIComponent(importId)}` : ""}`;
  const res = await fetch(url, { method: "POST", body: form, credentials: "include", cache: "no-store" });
  if (!res.ok) throw toApiError(res, await res.text());
  return res.json() as Promise<T>;
}

export const importsApi = {
  list: () => apiFetch<ImportLog[]>("/imports"),
  get: (id: string) => apiFetch<ImportLog & { conflictRecords: ConflictRecord[] }>(`/imports/${id}`),
  getConflicts: (id: string) => apiFetch<ConflictRecord[]>(`/imports/${id}/conflicts`),
  previewDeviceImport: (file: File) => uploadDeviceFile<DevicesPreview>("/imports/devices/preview", file),
  importDevices: (file: File, importId?: string) => uploadDeviceFile<DevicesImportResult>("/imports/devices", file, importId),
  resolveConflict: (importId: string, conflictId: string, resolution: "KEEP_EXISTING" | "ACCEPT_SOURCE" | "MARK_AS_REVIEWED") =>
    apiFetch<{ conflictId: string; resolution: string; result: string }>(`/imports/${importId}/conflicts/${conflictId}/resolve`, { method: "POST", body: JSON.stringify({ resolution }) }),
};

export const auditApi = {
  list: (params?: Record<string, string>) => {
    const q = new URLSearchParams(params ?? {}).toString();
    return apiFetch<{ items: AuditLog[]; total: number }>(`/audit-logs${q ? `?${q}` : ""}`);
  },
  forEntity: (entityType: string, entityId: string) =>
    apiFetch<{ items: AuditLog[]; total: number }>(`/audit-logs?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`),
};
export const filesApi = {
  listByReport: (reportId: string) => apiFetch<ReportFile[]>(`/reports/${reportId}/files`),
};
export const attachmentsApi = {
  listPermit: (reportId: string) => apiFetch<PermitAttachment[]>(`/attachments/permit?reportId=${encodeURIComponent(reportId)}`),
  // Multipart upload: must not set a JSON Content-Type, so raw fetch (like evidence upload).
  uploadPermit: async (reportId: string, file: File): Promise<PermitAttachment> => {
    const form = new FormData();
    form.append("reportId", reportId);
    form.append("file", file);
    const res = await fetch(`${API_BASE.replace(/\/$/, "")}/attachments/permit`, {
      method: "POST", body: form, credentials: "include", cache: "no-store",
    });
    if (!res.ok) throw toApiError(res, await res.text());
    return res.json() as Promise<PermitAttachment>;
  },
  deletePermit: (id: string) =>
    apiFetch<{ deleted: true; id: string }>(`/attachments/permit/${encodeURIComponent(id)}`, { method: "DELETE" }),
  // Server streamed download; reportId scopes the file to the report.
  permitFileUrl: (reportId: string, id: string) =>
    `${API_BASE.replace(/\/$/, "")}/attachments/permit/${encodeURIComponent(id)}/file?reportId=${encodeURIComponent(reportId)}`,
  downloadPermit: (reportId: string, id: string) =>
    apiDownload(`/attachments/permit/${encodeURIComponent(id)}/file?reportId=${encodeURIComponent(reportId)}`),
};

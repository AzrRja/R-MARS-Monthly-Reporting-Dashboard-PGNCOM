import { apiFetch, API_BASE, toApiError, apiDownload } from "./client";

export type SectionBundle = {
  schedules: any[];
  durations: any[];
  managements: any[];
  inspections: any[];
  corrective: any[];
  scheduleLink: { url: string | null; displayName: string | null } | null;
  evidences: any[];
  notes?: Record<string, string>;
};

const base = (reportId: string) => `/reports/${reportId}/sections`;

export const sectionApi = {
  all: (reportId: string) => apiFetch<SectionBundle>(base(reportId)),
  getNotes: (reportId: string) => apiFetch<Record<string, string>>(`${base(reportId)}/notes`),
  saveNote: (reportId: string, sectionKey: string, note: string) =>
    apiFetch<Record<string, string>>(`${base(reportId)}/notes`, { method: "PATCH", body: JSON.stringify({ sectionKey, note }) }),
  saveAllNotes: (reportId: string, notes: Record<string, string>) =>
    apiFetch<Record<string, string>>(`${base(reportId)}/notes`, { method: "PATCH", body: JSON.stringify({ notes }) }),
  schedule: (reportId: string, reportDeviceId: string, dto: { plannedCurrent?: string | null; realizedCurrent?: string | null; description?: string | null; plannedNext?: string | null }) =>
    apiFetch<unknown>(`${base(reportId)}/2.1/${reportDeviceId}`, { method: "PATCH", body: JSON.stringify(dto) }),
  duration: (reportId: string, reportDeviceId: string, dto: { duration?: string | null; durationSeconds?: number | string | null; rawDuration?: string | null; durationMinutes?: number | string | null; note?: string | null }) =>
    apiFetch<unknown>(`${base(reportId)}/2.2/${reportDeviceId}`, { method: "PATCH", body: JSON.stringify(dto) }),
  management: (reportId: string, reportDeviceId: string, dto: Record<string, string | null>) =>
    apiFetch<unknown>(`${base(reportId)}/2.3/${reportDeviceId}`, { method: "PATCH", body: JSON.stringify(dto) }),
  batchManagement: (reportId: string, items: Array<{ reportDeviceId: string; data: Record<string, string | null> }>) =>
    apiFetch<unknown>(`${base(reportId)}/2.3/batch`, { method: "PATCH", body: JSON.stringify({ items }) }),
  pullPrevious: (reportId: string) =>
    apiFetch<{ ok: boolean; message: string; updatedDevices: number; previousPeriod?: string }>(`${base(reportId)}/pull-previous`, { method: "POST" }),
  inspection: (reportId: string, reportDeviceId: string, dto: { parameterCode: string; status?: string | null; findingNote?: string | null }) =>
    apiFetch<unknown>(`${base(reportId)}/2.4/${reportDeviceId}`, { method: "PATCH", body: JSON.stringify(dto) }),
  batchInspection: (reportId: string, items: Array<{ reportDeviceId: string; parameterCode: string; status?: string | null; findingNote?: string | null }>) =>
    apiFetch<unknown>(`${base(reportId)}/2.4/batch`, { method: "PATCH", body: JSON.stringify({ items }) }),
  setAllInspectionOk: (reportId: string) =>
    apiFetch<{ ok: boolean; deviceCount: number; updatedCount: number }>(`${base(reportId)}/2.4/set-all-ok`, { method: "POST" }),
  correctiveCreate: (reportId: string, dto: Record<string, string | null>) =>
    apiFetch<unknown>(`${base(reportId)}/2.5`, { method: "POST", body: JSON.stringify(dto) }),
  correctiveDelete: (reportId: string, entryId: string) =>
    apiFetch<unknown>(`${base(reportId)}/2.5/${entryId}`, { method: "DELETE" }),
  scheduleLink: (reportId: string, dto: { url?: string | null; displayName?: string | null }) =>
    apiFetch<unknown>(`${base(reportId)}/2.6`, { method: "PATCH", body: JSON.stringify(dto) }),
  uploadEvidence: async (reportId: string, reportDeviceId: string, evidenceType: string, file: File, slotIndex: number = 0) => {
    const form = new FormData();
    form.append("evidenceType", evidenceType);
    form.append("slotIndex", String(slotIndex === 1 ? 1 : 0));
    form.append("file", file);
    const res = await fetch(`${API_BASE.replace(/\/$/, "")}${base(reportId)}/2.7/${reportDeviceId}/evidence`, {
      method: "POST", body: form, credentials: "include", cache: "no-store",
    });
    if (!res.ok) throw toApiError(res, await res.text());
    return res.json();
  },
  deleteEvidence: (reportId: string, evidenceId: string) =>
    apiFetch<unknown>(`${base(reportId)}/2.7/evidence/${evidenceId}`, { method: "DELETE" }),
  evidenceFileUrl: (reportId: string, evidenceId: string) =>
    `${API_BASE.replace(/\/$/, "")}/reports/${reportId}/evidence/${evidenceId}/file`,
  downloadEvidence: (reportId: string, evidenceId: string) =>
    apiDownload(`/reports/${reportId}/evidence/${evidenceId}/file`),
};

export function toInputDate(displayOrIso: string | null | undefined): string {
  if (!displayOrIso) return "";
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(displayOrIso);
  if (iso) return displayOrIso;
  const dmy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(displayOrIso);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return "";
}

export function toDisplayDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

import { apiFetch, apiDownload } from "./client";
import type { Report, ReportDevice, ReportFile, ValidateReportResponse, GenerateReportResponse } from "./types";

export type TemplateIdentity = {
  templateId: string;
  templateName: string;
  templateVersion: string;
  templateHash: string;
  shortHash: string;
};

export type AreaOption = { id: string; code: string; name: string; region: string };

export const reportsApi = {
  areas: () => apiFetch<AreaOption[]>(`/areas`),
  list: (params?: { area?: string; status?: string }) => {
    const q = new URLSearchParams(params as Record<string, string>).toString();
    return apiFetch<Report[]>(`/reports${q ? `?${q}` : ""}`);
  },
  get: (id: string) => apiFetch<Report & { reportDevices?: ReportDevice[]; reportFiles?: ReportFile[] }>(`/reports/${id}`),
  create: (dto: { region: string; area: string; periodStart: string; periodEnd: string; contractNumber?: string | null; templateVersion?: string | null }) =>
    apiFetch<Report>(`/reports`, { method: "POST", body: JSON.stringify(dto) }),
  template: () => apiFetch<TemplateIdentity>(`/templates/active`),
  update: (id: string, dto: {
    status?: string;
    periodStart?: string;
    periodEnd?: string;
    contractNumber?: string | null;
    title?: string | null;
    area?: string;
    generatedAt?: string | null;
  }) => apiFetch<Report>(`/reports/${id}`, { method: "PATCH", body: JSON.stringify(dto) }),
  remove: (id: string) => apiFetch<void>(`/reports/${id}`, { method: "DELETE" }),
  snapshot: (id: string) => apiFetch<ReportDevice[]>(`/reports/${id}/snapshot`, { method: "POST" }),
  assembly: (id: string) => apiFetch<unknown>(`/reports/${id}/assembly`),
  validate: (id: string) => apiFetch<ValidateReportResponse>(`/reports/${id}/validate`, { method: "POST" }),
  generate: (id: string) => apiFetch<GenerateReportResponse>(`/reports/${id}/generate`, { method: "POST" }),
  files: (id: string) => apiFetch<ReportFile[]>(`/reports/${id}/files`),
  fileOne: (reportId: string, fileId: string) => apiFetch<ReportFile>(`/reports/${reportId}/files/${fileId}`),
  download: (reportId: string, fileId: string) => apiDownload(`/reports/${reportId}/files/${fileId}/download`),
  downloadPdf: (reportId: string, fileId: string) => apiDownload(`/reports/${reportId}/files/${fileId}/pdf`),
  preview: (reportId: string, fileId: string) => apiDownload(`/reports/${reportId}/files/${fileId}/preview`),
  generateDocx: (id: string) => apiFetch<unknown>(`/reports/${id}/generate-docx`, { method: "POST" }),
};

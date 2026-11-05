import { apiFetch } from "./client";
import type { Device, DeviceConditionHistoryEntry } from "./types";

export const devicesApi = {
  list: (search?: string) =>
    apiFetch<Device[]>(`/devices${search ? `?search=${encodeURIComponent(search)}` : ""}`),
  get: (id: string) => apiFetch<Device>(`/devices/${id}`),
  create: (dto: { aliasRaw: string; location: string; radioType: string; serialNumber: string; subscribeNumber: string; gsmNumber?: string | null; imei1?: string | null; imei2?: string | null }) =>
    apiFetch<Device>("/devices", { method: "POST", body: JSON.stringify(dto) }),
  update: (id: string, dto: Partial<{ aliasRaw: string; location: string; radioType: string; serialNumber: string; subscribeNumber: string; gsmNumber: string | null; imei1: string | null; imei2: string | null; maintenanceNotes: string | null }>) =>
    apiFetch<Device>(`/devices/${id}`, { method: "PATCH", body: JSON.stringify(dto) }),
  updateCondition: (id: string, dto: { condition: string; note?: string | null }) =>
    apiFetch<Device>(`/devices/${id}/condition`, { method: "PATCH", body: JSON.stringify(dto) }),
  getConditionHistory: (id: string) =>
    apiFetch<DeviceConditionHistoryEntry[]>(`/devices/${id}/condition-history`),
  remove: (id: string) =>
    apiFetch<void>(`/devices/${id}`, { method: "DELETE" }),
};

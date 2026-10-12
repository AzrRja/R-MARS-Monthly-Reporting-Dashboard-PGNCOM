import { apiFetch } from "./client";
import type { Device } from "./types";
export const devicesApi = {
  list: () => apiFetch<Device[]>("/devices"),
  get: (id: string) => apiFetch<Device>(`/devices/${id}`),
  create: (dto: { aliasRaw: string; location: string; radioType: string; serialNumber: string; subscribeNumber: string; gsmNumber?: string | null; imei1?: string | null; imei2?: string | null }) =>
    apiFetch<Device>("/devices", { method: "POST", body: JSON.stringify(dto) }),
};

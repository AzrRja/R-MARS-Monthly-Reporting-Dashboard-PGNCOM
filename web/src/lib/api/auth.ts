import { apiFetch } from "./client";

export type AuthUser = {
  userId: string;
  username: string;
  email?: string | null;
  role: "ADMIN" | "PIC" | "VIEWER" | string;
};

export const authApi = {
  login: (dto: { username: string; password: string }) =>
    apiFetch<{ user: AuthUser }>(`/auth/login`, { method: "POST", body: JSON.stringify(dto) }),
  me: () => apiFetch<AuthUser>(`/auth/me`),
  logout: () => apiFetch<{ ok: boolean }>(`/auth/logout`, { method: "POST" }),
};

export function roleCan(role: string | undefined, action: "generate" | "validate" | "import" | "archive" | "create" | "edit" | "delete"): boolean {
  if (role === "ADMIN") return true;
  if (role === "PIC") return action === "generate" || action === "validate" || action === "edit" || action === "delete";
  return false;
}

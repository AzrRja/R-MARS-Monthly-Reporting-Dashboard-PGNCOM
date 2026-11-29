import { apiFetch } from "./client";

export type AuthUser = {
  userId: string;
  username: string;
  email?: string | null;
  role: "ADMIN" | "PIC" | "VIEWER" | string;
};

export type UserRecord = {
  id: string;
  username: string;
  email?: string | null;
  role: "ADMIN" | "PIC" | "VIEWER" | string;
  createdAt: string;
};

export const authApi = {
  login: (dto: { username: string; password: string }) =>
    apiFetch<{ user: AuthUser }>(`/auth/login`, { method: "POST", body: JSON.stringify(dto) }),
  me: () => apiFetch<AuthUser>(`/auth/me`),
  logout: () => apiFetch<{ ok: boolean }>(`/auth/logout`, { method: "POST" }),
  listUsers: () => apiFetch<UserRecord[]>(`/auth/users`),
  createUser: (dto: { username: string; password: string; role: string; email?: string }) =>
    apiFetch<UserRecord>(`/auth/users`, { method: "POST", body: JSON.stringify(dto) }),
  resetPassword: (userId: string, password: string) =>
    apiFetch<{ ok: boolean; message: string }>(`/auth/users/${encodeURIComponent(userId)}/password`, {
      method: "PATCH",
      body: JSON.stringify({ password }),
    }),
};

export function roleCan(role: string | undefined, action: "generate" | "validate" | "import" | "archive" | "create" | "edit" | "delete"): boolean {
  if (role === "ADMIN") return true;
  if (role === "PIC") return action === "generate" || action === "validate" || action === "edit" || action === "delete";
  return false;
}

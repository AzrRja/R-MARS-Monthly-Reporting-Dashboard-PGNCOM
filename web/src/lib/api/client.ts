// Backend NestJS API default port is 3100 (frontend Next.js runs on 3001).
const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3100";

function url(path: string) {
  return `${BASE.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Typed API error carrying HTTP status plus optional rate-limit retry hint. */
export class ApiError extends Error {
  readonly status: number;
  readonly retryAfter?: number;

  constructor(status: number, statusText: string, message: string, retryAfter?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

const RATE_LIMIT_DEFAULT_MESSAGE = "Terlalu banyak permintaan — coba lagi beberapa saat lagi";

function parseRetryAfter(res: Response, body: unknown): number | undefined {
  const header = res.headers?.get?.("Retry-After");
  const candidates: unknown[] = [header];
  if (body && typeof body === "object") candidates.push((body as Record<string, unknown>).retryAfter);
  for (const c of candidates) {
    if (c === undefined || c === null || c === "") continue;
    const n = typeof c === "number" ? c : parseInt(String(c).trim(), 10);
    if (Number.isFinite(n) && n >= 0 && String(c).trim() !== "") return Math.floor(n);
  }
  return undefined;
}

function messageFrom(bodyText: string): string {
  if (!bodyText) return "";
  try {
    const parsed = JSON.parse(bodyText);
    if (parsed && typeof parsed.message === "string" && parsed.message) return parsed.message;
  } catch {}
  if (/^\s*<!DOCTYPE|^\s*<html/i.test(bodyText)) {
    return "Layanan API tidak dapat dijangkau atau rute tidak ditemukan";
  }
  return bodyText;
}

/**
 * Single source of truth for turning a non-2xx response into an ApiError.
 *
 * Non-429 keeps the legacy `${status} ${statusText}: ${msg}` contract.
 * 429 gets a human-readable wait message with the remaining seconds.
 */
export function toApiError(res: Response, bodyText: string): ApiError {
  const raw = messageFrom(bodyText);
  if (res.status === 429) {
    let retryAfter: number | undefined;
    try {
      retryAfter = parseRetryAfter(res, bodyText ? JSON.parse(bodyText) : undefined);
    } catch {
      retryAfter = parseRetryAfter(res, undefined);
    }
    const message =
      retryAfter !== undefined
        ? `Terlalu banyak permintaan — coba lagi dalam ${retryAfter} detik`
        : `${res.status} ${res.statusText}: ${RATE_LIMIT_DEFAULT_MESSAGE}`;
    return new ApiError(res.status, res.statusText, message, retryAfter);
  }
  const message = `${res.status} ${res.statusText}: ${raw}`;
  return new ApiError(res.status, res.statusText, message);
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url(path), {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    credentials: "include",
    cache: "no-store",
  });
  if (!res.ok) {
    throw toApiError(res, await res.text());
  }
  if (res.status === 204) return undefined as T;
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) return res.json() as Promise<T>;
  return res.text() as unknown as T;
}

export async function apiDownload(path: string): Promise<Blob> {
  const res = await fetch(url(path), { cache: "no-store", credentials: "include" });
  if (!res.ok) throw toApiError(res, await res.text());
  return res.blob();
}

export const API_BASE = BASE;

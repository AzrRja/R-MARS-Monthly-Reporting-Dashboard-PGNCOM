import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { apiFetch, apiDownload, toApiError, ApiError } from "./client";

const BASE = "http://localhost:3100";

describe("apiFetch", () => {
  let fetchMock: any;
  beforeEach(() => { fetchMock = vi.fn(); (global as any).fetch = fetchMock; });
  afterEach(() => vi.restoreAllMocks());

  it("GET /reports uses correct method and URL", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [], text: async () => "[]" });
    await apiFetch("/reports");
    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/reports`, expect.objectContaining({ cache: "no-store" }));
  });

  it("GET /reports/:id uses correct URL", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ id: "r1" }), text: async () => "{}" });
    await apiFetch("/reports/r1");
    expect(fetchMock.mock.calls[0][0]).toContain("/reports/r1");
  });

  it("POST /reports/:id/validate uses POST", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ reportId: "r1", passed: true }), text: async () => "{}" });
    await apiFetch("/reports/r1/validate", { method: "POST" });
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");
  });

  it("POST /reports/:id/generate uses POST with reportId", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ reportId: "r1" }), text: async () => "{}" });
    await apiFetch("/reports/r1/generate", { method: "POST" });
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");
    expect(fetchMock.mock.calls[0][0]).toContain("/reports/r1/generate");
  });

  it("GET /reports/:id/files uses correct URL", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [], text: async () => "[]" });
    await apiFetch("/reports/r1/files");
    expect(fetchMock.mock.calls[0][0]).toContain("/reports/r1/files");
  });

  it("GET /reports/:id/files/:fileId uses both ids", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ id: "f1" }), text: async () => "{}" });
    await apiFetch("/reports/r1/files/f1");
    expect(fetchMock.mock.calls[0][0]).toContain("/reports/r1/files/f1");
  });

  it("error response handling includes status and message", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 400, statusText: "Bad Request", text: async () => JSON.stringify({ message: "validation failed" }), headers: { get: () => null } });
    await expect(apiFetch("/reports/bad")).rejects.toThrow("400");
  });

  it("apiDownload uses reportId and fileId", async () => {
    const blob = new Blob(["x"]);
    fetchMock.mockResolvedValue({ ok: true, blob: async () => blob });
    const res = await apiDownload("/reports/r1/files/f1");
    expect(fetchMock.mock.calls[0][0]).toContain("/reports/r1/files/f1");
    expect(res).toBe(blob);
  });

  it("429 produces ApiError with status, retryAfter and localized wait message", async () => {
    const res = new Response(JSON.stringify({ statusCode: 429, code: "RATE_LIMITED", message: "ThrottlerException: Too Many Requests", retryAfter: 45 }), {
      status: 429,
      statusText: "Too Many Requests",
      headers: { "Retry-After": "45", "Content-Type": "application/json" },
    });
    const err = toApiError(res, await res.text());
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(429);
    expect(err.retryAfter).toBe(45);
    expect(err.message).toContain("45 detik");
  });

  it("429 via apiFetch rejects with ApiError carrying retryAfter", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 429,
      statusText: "Too Many Requests",
      headers: { get: (h: string) => (h === "Retry-After" ? "45" : null) },
      text: async () => JSON.stringify({ statusCode: 429, code: "RATE_LIMITED", message: "ThrottlerException: Too Many Requests" }),
    });
    let err: ApiError | undefined;
    try {
      await apiFetch("/auth/login", { method: "POST" });
    } catch (e) {
      err = e as ApiError;
    }
    expect(err).toBeInstanceOf(ApiError);
    const e = err as ApiError;
    expect(e.status).toBe(429);
    expect(e.retryAfter).toBe(45);
    expect(e.message).toContain("45 detik");
  });

  it("429 without Retry-After does not crash and returns a generic rate-limit message", async () => {
    const res = new Response("nope", { status: 429, statusText: "Too Many Requests" });
    const err = toApiError(res, "nope");
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(429);
    expect(err.retryAfter).toBeUndefined();
    expect(err.message).toContain("429");
    expect(err.message).toContain("Too Many Requests");
  });

  it("non-429 errors keep the status-prefixed contract", async () => {
    const res = new Response(JSON.stringify({ message: "validation failed" }), {
      status: 400,
      statusText: "Bad Request",
      headers: { "Content-Type": "application/json" },
    });
    const err = toApiError(res, await res.text());
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message.startsWith("400")).toBe(true);
    expect(err.message).toContain("validation failed");
    expect(err.retryAfter).toBeUndefined();
  });
});

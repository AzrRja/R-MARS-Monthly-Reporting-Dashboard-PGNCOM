import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useParams: vi.fn(() => ({})),
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/conflicts",
}));
vi.mock("next/link", () => ({
  default: ({ children, href }: any) => <a href={href}>{children}</a>,
}));

import ConflictsPage from "@/app/conflicts/page";
import AuditPage from "@/app/audit/page";

const conflictRow = {
  id: "c1", importLogId: "il1",
  fieldName: "MASTER_DATA_CONFLICT:LOCATION_CHANGED",
  sourceValue: "Lampung Selatan", existingValue: "Lampung",
  sourceName: "devices.csv", normalizedMatch: "sub:0000163|line:5",
  resolution: "UNRESOLVED", resolutionType: null, resolvedBy: null, resolvedAt: null,
  decidedBy: null, decidedAt: null, createdAt: new Date().toISOString(),
};

function mockConflictsApi(role = "ADMIN", rows: any[] = [{ ...conflictRow }]) {
  (global as any).fetch = vi.fn().mockImplementation((url: string, init?: any) => {
    if (url.includes("/auth/me")) {
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ userId: "u1", username: "admin", role }), text: async () => "{}" });
    }
    if (url.includes("/resolve")) {
      const body = JSON.parse(init?.body ?? "{}");
      expect(body.actorUserId).toBeUndefined();
      expect(body.actorRole).toBeUndefined();
      expect(body.decidedBy).toBeUndefined();
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ conflictId: "c1", resolution: body.resolution, result: "RESOLVED" }), text: async () => "{}" });
    }
    if (url.includes("/audit-logs")) {
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ items: [], total: 0 }), text: async () => "{}" });
    }
    if (url.includes("/imports")) {
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [{ id: "il1", sourceName: "devices.csv", conflictRecords: rows }], text: async () => "[]" });
    }
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" });
  });
}

describe("PLAN P — Conflict resolution UI", () => {
  beforeEach(() => { vi.restoreAllMocks(); mockPush.mockReset(); });

  it("conflict display shows code, type, existing vs incoming", async () => {
    mockConflictsApi();
    render(<ConflictsPage />);
    await waitFor(() => expect(screen.getByText("LOCATION_CHANGED")).toBeInTheDocument());
    expect(screen.getByText("Lampung")).toBeInTheDocument();
    expect(screen.getByText("Lampung Selatan")).toBeInTheDocument();
    expect(screen.getByText("MASTER_DATA_CONFLICT")).toBeInTheDocument();
  });

  it("RBAC: VIEWER sees no resolution controls", async () => {
    mockConflictsApi("VIEWER");
    render(<ConflictsPage />);
    await waitFor(() => expect(screen.getByText("LOCATION_CHANGED")).toBeInTheDocument());
    expect(screen.queryByLabelText("Keep existing for c1")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Accept source for c1")).not.toBeInTheDocument();
    expect(screen.getByText("VIEWER read-only")).toBeInTheDocument();
  });

  it("RBAC: PIC sees resolution controls (preserved policy)", async () => {
    mockConflictsApi("PIC");
    render(<ConflictsPage />);
    await waitFor(() => expect(screen.getByLabelText("Keep existing for c1")).toBeInTheDocument());
    expect(screen.getByLabelText("Accept source for c1")).toBeInTheDocument();
  });

  it("KEEP_EXISTING flow posts resolution only, never actor", async () => {
    mockConflictsApi();
    render(<ConflictsPage />);
    await waitFor(() => expect(screen.getByLabelText("Keep existing for c1")).toBeInTheDocument());
    await userEvent.click(screen.getByLabelText("Keep existing for c1"));
    await waitFor(() => {
      const calls = (global as any).fetch.mock.calls.filter((c: any[]) => c[0].includes("/resolve"));
      expect(calls.length).toBe(1);
      expect(calls[0][1].body).toContain("KEEP_EXISTING");
    });
  });

  it("ACCEPT_SOURCE requires confirmation", async () => {
    mockConflictsApi();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<ConflictsPage />);
    await waitFor(() => expect(screen.getByLabelText("Accept source for c1")).toBeInTheDocument());
    await userEvent.click(screen.getByLabelText("Accept source for c1"));
    expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining("Historical report snapshots will not be modified"));
    const calls = (global as any).fetch.mock.calls.filter((c: any[]) => c[0].includes("/resolve"));
    expect(calls.length).toBe(0);
    confirmSpy.mockRestore();
  });

  it("ACCEPT_SOURCE confirmed posts and shows snapshot-safe notice", async () => {
    mockConflictsApi();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<ConflictsPage />);
    await waitFor(() => expect(screen.getByLabelText("Accept source for c1")).toBeInTheDocument());
    await userEvent.click(screen.getByLabelText("Accept source for c1"));
    await waitFor(() => expect(screen.getByRole("status")).toBeInTheDocument());
    expect(screen.getByRole("status").textContent).toContain("Historical snapshots unchanged");
    (window.confirm as any).mockRestore?.();
  });

  it("resolved state shows actor + timestamp, no controls", async () => {
    mockConflictsApi("ADMIN", [{ ...conflictRow, resolution: "RESOLVED", resolutionType: "KEEP_EXISTING", resolvedBy: "u-admin-1", resolvedAt: new Date().toISOString() }]);
    render(<ConflictsPage />);
    await waitFor(() => expect(screen.getByText(/u-admin-1/)).toBeInTheDocument());
    expect(screen.queryByLabelText("Keep existing for c1")).not.toBeInTheDocument();
  });

  it("audit page lists actor, action, entity, timestamp", async () => {
    (global as any).fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/auth/me")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ userId: "u1", username: "a", role: "ADMIN" }), text: async () => "{}" });
      }
      if (url.includes("/audit-logs")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ items: [{ id: "a1", actorUserId: "u-admin-1", actorRole: "ADMIN", action: "CONFLICT_RESOLVED", entityType: "ConflictRecord", entityId: "c1", metadata: JSON.stringify({ result: "RESOLVED" }), ipAddress: null, userAgent: null, createdAt: new Date().toISOString() }], total: 1 }), text: async () => "{}" });
      }
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" });
    });
    render(<AuditPage />);
    await waitFor(() => expect(screen.getAllByText("CONFLICT_RESOLVED").length).toBeGreaterThan(0));
    expect(screen.getByText(/u-admin-1/)).toBeInTheDocument();
  });
});

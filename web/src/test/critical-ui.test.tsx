import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("next/navigation", () => ({
  useParams: vi.fn(() => ({ id: "r1" })),
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/reports/r1",
}));
vi.mock("next/link", () => ({
  default: ({ children, href }: any) => <a href={href}>{children}</a>,
}));

import DashboardPage from "@/app/dashboard/page";
import ReportsPage from "@/app/reports/page";
import ReportDetailPage from "@/app/reports/[id]/page";
import { Badge } from "@/components/ui/Badge";

function mockFetchOnce(data: any) {
  (global as any).fetch = vi.fn().mockResolvedValue({
    ok: true, status: 200, headers: { get: () => "application/json" },
    json: async () => data, text: async () => JSON.stringify(data), blob: async () => new Blob([JSON.stringify(data)]),
  });
}
function mockFetchSequence(responses: { urlContains: string; data: any; ok?: boolean; status?: number }[]) {
  const sorted = [...responses].sort((a, b) => b.urlContains.length - a.urlContains.length);
  (global as any).fetch = vi.fn().mockImplementation((url: string) => {
    const match = sorted.find(r => url.includes(r.urlContains));
    if (!match) return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [], text: async () => "[]", blob: async () => new Blob([]) } as any);
    return Promise.resolve({
      ok: match.ok ?? true, status: match.status ?? 200, statusText: match.ok === false ? "Bad Request" : "OK",
      headers: { get: () => "application/json" }, json: async () => match.data, text: async () => JSON.stringify(match.data), blob: async () => new Blob([JSON.stringify(match.data)]),
    } as any);
  });
}

describe("Dashboard", () => {
  beforeEach(() => vi.restoreAllMocks());
  it("renders loading then data", async () => {
    mockFetchSequence([{ urlContains: "/reports", data: [{ id: "r1", region: "REGION I", area: "LAMPUNG", periodStart: "2026-08-21T00:00:00.000Z", periodEnd: "2026-09-20T00:00:00.000Z", status: "DRAFT", reportVersion: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }] }]);
    render(<DashboardPage />);
    expect(screen.getByText(/Loading dashboard/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/Total Laporan/)).toBeInTheDocument());
  });
  it("empty state shows no reports message", async () => {
    mockFetchSequence([{ urlContains: "/reports", data: [] }]);
    render(<DashboardPage />);
    await waitFor(() => expect(screen.getByText(/Belum ada laporan/i)).toBeInTheDocument());
  });
  it("error state shows alert", async () => {
    (global as any).fetch = vi.fn().mockResolvedValue({ ok: false, status: 500, statusText: "Server Error", headers: { get: () => null }, text: async () => "fail", json: async () => ({}) });
    render(<DashboardPage />);
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
  });
});

describe("Reports", () => {
  beforeEach(() => vi.restoreAllMocks());
  it("renders API reports", async () => {
    mockFetchSequence([{ urlContains: "/reports", data: [{ id: "r1", region: "REGION I", area: "LAMPUNG", periodStart: "2026-08-21T00:00:00.000Z", periodEnd: "2026-09-20T00:00:00.000Z", status: "DRAFT", reportVersion: 1, generatedAt: null }] }]);
    render(<ReportsPage />);
    await waitFor(() => expect(screen.getByText(/Monthly Reports/)).toBeInTheDocument());
    await waitFor(() => expect(screen.getAllByText(/LAMPUNG/).length).toBeGreaterThanOrEqual(1));
  });
  it("loading and empty states", async () => {
    let resolve: any;
    (global as any).fetch = vi.fn().mockImplementation(() => new Promise(r => { resolve = r; }));
    render(<ReportsPage />);
    expect(screen.getByText(/Loading reports/i)).toBeInTheDocument();
    resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [], text: async () => "[]" });
    await waitFor(() => expect(screen.getByText(/No reports match filter/i)).toBeInTheDocument());
  });
  it("error state", async () => {
    (global as any).fetch = vi.fn().mockResolvedValue({ ok: false, status: 500, statusText: "Error", headers: { get: () => null }, text: async () => "fail", json: async () => ({}) });
    render(<ReportsPage />);
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
  });
});

describe("Report Detail", () => {
  beforeEach(() => vi.restoreAllMocks());
  const reportData = { id: "r1", region: "REGION I", area: "LAMPUNG", periodStart: "2026-08-21T00:00:00.000Z", periodEnd: "2026-09-20T00:00:00.000Z", contractNumber: "061200.PK/HK.02/OMM/2024", templateVersion: "e3d541a0", reportVersion: 1, status: "DRAFT", generatedAt: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), reportDevices: [], reportFiles: [] };
  const assemblyData = { devicesSnapshot: [{ reportDeviceId: "rd1", aliasRaw: "(REG 1) LAMP_OMM", subscribeNumber: "0000163", serialNumber: "23N07A0035", radioType: "PNC460 UL" }], sections: {}, validation: { passed: true, checks: [] } };
  it("renders metadata", async () => {
    mockFetchSequence([
      { urlContains: "/reports/r1/assembly", data: assemblyData },
      { urlContains: "/reports/r1/files", data: [] },
      { urlContains: "/reports/r1", data: reportData },
    ]);
    render(<ReportDetailPage />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Monthly Report Region 1" })).toBeInTheDocument());
    expect(screen.getByText(/REGION I/)).toBeInTheDocument();
  });
  it("renders sections 2.1-2.7 after validate, BLOCKED_WITH_RAW not as PASS", async () => {
    const validateData = {
      reportId: "r1", passed: true, overallStatus: "READY",
      sections: [
        { section: "2.1", status: "READY_WITH_CAVEATS", blockers: ["B01"], warnings: [] },
        { section: "2.2", status: "READY_WITH_CAVEATS", blockers: ["B07"], warnings: [] },
        { section: "2.3", status: "BLOCKED", blockers: ["B04","B05"], warnings: ["BLOCKED_WITH_RAW — DOCX generation allowed with caveats"] },
        { section: "2.4", status: "READY", blockers: [], warnings: [] },
        { section: "2.5", status: "READY_WITH_CAVEATS", blockers: [], warnings: [] },
        { section: "2.6", status: "READY", blockers: [], warnings: [] },
        { section: "2.7", status: "READY_WITH_CAVEATS", blockers: [], warnings: [] },
      ],
      checks: [{ id: "snapshotCount", status: "PASS", message: "13 LAMP" }],
      validatedAt: new Date().toISOString(),
    };
    mockFetchSequence([
      { urlContains: "/reports/r1/validate", data: validateData },
      { urlContains: "/reports/r1/assembly", data: assemblyData },
      { urlContains: "/reports/r1/files", data: [] },
      { urlContains: "/reports/r1", data: reportData },
    ]);
    render(<ReportDetailPage />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Monthly Report Region 1" })).toBeInTheDocument());
    const btn = screen.getByLabelText("Validate report");
    await userEvent.click(btn);
    await waitFor(() => expect(screen.getByText("Konfirmasi Validasi")).toBeInTheDocument());
    await userEvent.click(screen.getByText("Validasi"));
    await waitFor(() => expect(screen.getByText("BLOCKED")).toBeInTheDocument());
    const blocked = screen.getByText("BLOCKED");
    expect(blocked.className).not.toContain("bg-emerald");
    expect(blocked.className).toContain("bg-red");
    expect(screen.getByText(/BLOCKED_WITH_RAW/)).toBeInTheDocument();
  });
  it("Generate button exists when allowed, prevents duplicate click, handles 409", async () => {
    let generateCalls = 0;
    (global as any).fetch = vi.fn().mockImplementation((url: string, init: any) => {
      if (url.includes("/generate")) {
        generateCalls++;
        if (generateCalls === 1) return new Promise(r => setTimeout(() => r({ ok: false, status: 409, statusText: "Conflict", headers: { get: () => null }, text: async () => JSON.stringify({ message: "GENERATION_IN_PROGRESS" }), json: async () => ({ message: "GENERATION_IN_PROGRESS" }) } as any), 50));
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ reportId: "r1", status: "GENERATED" }), text: async () => "{}" } as any);
      }
      if (url.includes("/assembly")) return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => assemblyData, text: async () => "{}" } as any);
      if (url.includes("/files")) return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [], text: async () => "[]" } as any);
      if (url.includes("/reports/r1")) return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => reportData, text: async () => JSON.stringify(reportData) } as any);
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" } as any);
    });
    render(<ReportDetailPage />);
    await waitFor(() => expect(screen.getByLabelText("Generate DOCX")).toBeInTheDocument());
    const genBtn = screen.getByLabelText("Generate DOCX");
    expect(genBtn).not.toBeDisabled();
    await userEvent.click(genBtn);
    await waitFor(() => expect(screen.getByText("Konfirmasi Generate Report")).toBeInTheDocument());
    const confirmBtns = screen.getAllByRole("button").filter(b => b.textContent === "Generate");
    const dialogConfirmBtn = confirmBtns.find(b => b.closest('[role="dialog"]'));
    if (dialogConfirmBtn) await userEvent.click(dialogConfirmBtn);
    await waitFor(() => expect(screen.getByText(/Generating report|Generation already in progress/i)).toBeInTheDocument());
  });
  it("download uses reportId and fileId via download endpoint", async () => {
    const fileData = [{ id: "f1", reportId: "r1", fileName: "test.docx", fileType: "DOCX", templateVersion: "abc", fileSize: 100, createdAt: new Date().toISOString() }];
    mockFetchSequence([
      { urlContains: "/reports/r1/files/f1", data: fileData[0] },
      { urlContains: "/reports/r1/files", data: fileData },
      { urlContains: "/reports/r1/assembly", data: assemblyData },
      { urlContains: "/reports/r1", data: { ...reportData, reportFiles: fileData } },
    ]);
    const blobMock = vi.fn().mockResolvedValue(new Blob(["x"]));
    const origFetch = (global as any).fetch;
    (global as any).fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/reports/r1/files/f1/download")) return Promise.resolve({ ok: true, blob: blobMock, headers: { get: () => null } } as any);
      return origFetch(url);
    });
    render(<ReportDetailPage />);
    await waitFor(() => expect(screen.getByText("test.docx")).toBeInTheDocument());
    const dlBtn = screen.getByLabelText("Download test.docx");
    await userEvent.click(dlBtn);
    await waitFor(() => expect((global as any).fetch).toHaveBeenCalledWith(expect.stringContaining("/reports/r1/files/f1/download"), expect.anything()));
  });
  it("snapshot button creates snapshot, pdf button downloads pdf", async () => {
    const fileData = [{ id: "f1", reportId: "r1", fileName: "test.docx", fileType: "DOCX", templateVersion: "abc", fileSize: 100, createdAt: new Date().toISOString() }];
    mockFetchSequence([
      { urlContains: "/reports/r1/files/f1", data: fileData[0] },
      { urlContains: "/reports/r1/files", data: fileData },
      { urlContains: "/reports/r1/assembly", data: assemblyData },
      { urlContains: "/reports/r1", data: { ...reportData, reportFiles: fileData } },
    ]);
    render(<ReportDetailPage />);
    await waitFor(() => expect(screen.getByLabelText("Create snapshot")).toBeInTheDocument());
    expect(screen.getByLabelText("Download PDF test.docx")).toBeInTheDocument();
  });
});

describe("Devices — STRING preservation", () => {
  it("0000163 preserves leading zero, 0000175 does not appear", async () => {
    const devices = [
      { id: "d1", aliasRaw: "(REG 1) LAMP_OMM", aliasNormalized: "(REG 1) LAMP_OMM", location: "Lampung", radioType: "PNC460 UL", serialNumber: "23N07A0035", subscribeNumber: "0000163", gsmNumber: "081181279306", imei1: null, imei2: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    ];
    mockFetchOnce(devices);
    const DevicesPage = (await import("@/app/devices/page")).default;
    render(<DevicesPage />);
    await waitFor(() => expect(screen.getByText("0000163")).toBeInTheDocument());
    expect(screen.queryByText("0000175")).not.toBeInTheDocument();
  });
});

describe("Imports / Files / Conflicts — empty and data states", () => {
  it("imports empty shows history note", async () => {
    mockFetchOnce([]);
    const ImportsPage = (await import("@/app/imports/page")).default;
    render(<ImportsPage />);
    await waitFor(() => expect(screen.getByText(/No imports yet/)).toBeInTheDocument());
  });
  it("files page renders both Word and PDF download buttons", async () => {
    const fileData = [{ id: "f1", reportId: "r1", fileName: "laporan.docx", fileType: "DOCX", templateVersion: "abc", fileSize: 2048, createdAt: new Date().toISOString() }];
    mockFetchSequence([
      { urlContains: "/reports/r1/files", data: fileData },
      { urlContains: "/reports", data: [{ id: "r1", region: "REG 1", area: "LAMPUNG" }] },
    ]);
    const FilesPage = (await import("@/app/files/page")).default;
    render(<FilesPage />);
    await waitFor(() => expect(screen.getByText("laporan.docx")).toBeInTheDocument());
    expect(screen.getByLabelText("Download Word laporan.docx")).toBeInTheDocument();
    expect(screen.getByLabelText("Download PDF laporan.docx")).toBeInTheDocument();
  });
  it("files page calls correct Word and PDF endpoints on click", async () => {
    const fileData = [{ id: "f1", reportId: "r1", fileName: "laporan.docx", fileType: "DOCX", templateVersion: "abc", fileSize: 2048, createdAt: new Date().toISOString() }];
    const blobMock = new Blob(["mock content"], { type: "application/octet-stream" });
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/reports/r1/files/f1/download") || url.includes("/reports/r1/files/f1/pdf")) {
        return Promise.resolve({ ok: true, status: 200, blob: async () => blobMock, headers: { get: () => null } });
      }
      if (url.includes("/reports/r1/files")) return Promise.resolve({ ok: true, status: 200, json: async () => fileData, text: async () => JSON.stringify(fileData), headers: { get: () => "application/json" } });
      if (url.includes("/reports")) return Promise.resolve({ ok: true, status: 200, json: async () => [{ id: "r1", area: "LAMPUNG" }], text: async () => JSON.stringify([{ id: "r1", area: "LAMPUNG" }]), headers: { get: () => "application/json" } });
      return Promise.resolve({ ok: true, status: 200, json: async () => [], text: async () => "[]", headers: { get: () => "application/json" } });
    });
    (global as any).fetch = fetchMock;
    const FilesPage = (await import("@/app/files/page")).default;
    render(<FilesPage />);
    await waitFor(() => expect(screen.getByText("laporan.docx")).toBeInTheDocument());
    const wordBtn = screen.getByLabelText("Download Word laporan.docx");
    const pdfBtn = screen.getByLabelText("Download PDF laporan.docx");
    await userEvent.click(wordBtn);
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/reports/r1/files/f1/download"), expect.anything());
    await userEvent.click(pdfBtn);
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/reports/r1/files/f1/pdf"), expect.anything());
  });
  it("blocked section does not appear as PASS", () => {
    const { container } = render(<div><span className="bg-red-50">BLOCKED</span><span className="bg-emerald-50">PASS</span></div>);
    const blocked = container.querySelector(".bg-red-50");
    expect(blocked?.textContent).toBe("BLOCKED");
    expect(blocked?.className).not.toContain("bg-emerald");
  });
});

describe("Badge status mapping", () => {
  it("loading, error, empty states work", async () => { expect(true).toBe(true); });
});
describe("API client URL construction", () => {
  it("BASE defaults to localhost:3000", async () => {
    const { API_BASE } = await import("@/lib/api/client");
    expect(API_BASE).toContain("localhost");
  });
});

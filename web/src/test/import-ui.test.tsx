import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useParams: vi.fn(() => ({})),
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/imports",
}));
vi.mock("next/link", () => ({
  default: ({ children, href }: any) => <a href={href}>{children}</a>,
}));

import ImportsPage from "@/app/imports/page";

const previewOk = {
  importId: "abc123",
  sourceFileName: "Rekapitulasi_Perangkat_Radio_POC.csv",
  fileHash: "deadbeef".repeat(8),
  rowCount: 75,
  columns: ["Lokasi", "Alias", "Tipe Radio POC", "Serial Number (SN)", "Subscribe Number", "GSM Number", "IMEI 1", "IMEI 2"],
  previewRows: [
    { lineNo: 2, raw: { "Lokasi": "Lampung", "Alias": "(REG 1) LAMP_OMM", "Tipe Radio POC": "PNC460 UL", "Serial Number (SN)": "23N07A0035", "Subscribe Number": "0000163", "GSM Number": "081181279306", "IMEI 1": "864793069120363", "IMEI 2": "864793069120371" }, valid: true, errors: [], duplicateInFile: false, duplicateInDb: false },
  ],
  validation: { schemaValid: true, validRows: 75, invalidRows: 0, duplicateInFile: 0, duplicateInDb: 0, readyToImport: true, schema: { missingColumns: [], duplicateColumns: [], unexpectedColumns: [], errors: [] } },
  conflicts: [
    { code: "LOCATION_CHANGED", class: "MASTER_DATA_CONFLICT", fieldName: "location", existingValue: "Lampung", incomingValue: "Lampung Selatan", severity: "REVIEW_REQUIRED", lineNo: 5 },
  ],
  domainNotes: [],
};

describe("PLAN O — Import UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockPush.mockReset();
  });

  function mockApi(logs: any[] = [], role = "ADMIN") {
    (global as any).fetch = vi.fn().mockImplementation((url: string, init?: any) => {
      if (url.includes("/auth/me")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ userId: "u1", username: "a", role }), text: async () => "{}" });
      }
      if (url.includes("/imports/devices/preview")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => previewOk, text: async () => "{}" });
      }
      if (url.includes("/imports/devices")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ importId: "il1", reused: false, status: "SUCCESS_WITH_CONFLICTS", inserted: 74, skipped: 1, failed: 0, conflicts: 1, sourceHash: "deadbeef" }), text: async () => "{}" });
      }
      if (url.includes("/imports")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => logs, text: async () => "[]" });
      }
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" });
    });
  }

  it("import page renders upload", async () => {
    mockApi([]);
    render(<ImportsPage />);
    await waitFor(() => expect(screen.getByLabelText("Choose device file")).toBeInTheDocument());
  });

  it("file selection then preview shows validation + 0000163 STRING", async () => {
    mockApi([]);
    render(<ImportsPage />);
    await waitFor(() => expect(screen.getByLabelText("Choose device file")).toBeInTheDocument());
    const input = screen.getByLabelText("Choose device file") as HTMLInputElement;
    const file = new File(["Lokasi,Alias\nLampung,X"], "devices.csv", { type: "text/csv" });
    await userEvent.upload(input, file);
    await userEvent.click(screen.getByLabelText("Preview import"));
    await waitFor(() => expect(screen.getByText(/Schema valid/)).toBeInTheDocument());
    expect(screen.getByText("0000163")).toBeInTheDocument();
    expect(screen.queryByText("0000175")).not.toBeInTheDocument();
  });

  it("critical schema error blocks import", async () => {
    (global as any).fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/auth/me")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ userId: "u1", username: "a", role: "ADMIN" }), text: async () => "{}" });
      }
      if (url.includes("/imports/devices/preview")) {
        const bad = { ...previewOk, validation: { ...previewOk.validation, schemaValid: false, readyToImport: false, schema: { missingColumns: ["Alias"], duplicateColumns: [], unexpectedColumns: [], errors: ["missing columns: Alias"] } } };
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => bad, text: async () => "{}" });
      }
      if (url.includes("/imports")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [], text: async () => "[]" });
      }
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" });
    });
    render(<ImportsPage />);
    await waitFor(() => expect(screen.getByLabelText("Choose device file")).toBeInTheDocument());
    const input = screen.getByLabelText("Choose device file") as HTMLInputElement;
    await userEvent.upload(input, new File(["x"], "bad.csv", { type: "text/csv" }));
    await userEvent.click(screen.getByLabelText("Preview import"));
    await waitFor(() => expect(screen.getByText(/Schema invalid/)).toBeInTheDocument());
    expect(screen.queryByLabelText("Import devices")).not.toBeInTheDocument();
  });

  it("conflicts displayed with review required", async () => {
    mockApi([]);
    render(<ImportsPage />);
    await waitFor(() => expect(screen.getByLabelText("Choose device file")).toBeInTheDocument());
    const input = screen.getByLabelText("Choose device file") as HTMLInputElement;
    await userEvent.upload(input, new File(["x"], "devices.csv", { type: "text/csv" }));
    await userEvent.click(screen.getByLabelText("Preview import"));
    await waitFor(() => expect(screen.getByText("LOCATION_CHANGED")).toBeInTheDocument());
  });

  it("successful import result shows counts", async () => {
    mockApi([]);
    render(<ImportsPage />);
    await waitFor(() => expect(screen.getByLabelText("Choose device file")).toBeInTheDocument());
    const input = screen.getByLabelText("Choose device file") as HTMLInputElement;
    await userEvent.upload(input, new File(["x"], "devices.csv", { type: "text/csv" }));
    await userEvent.click(screen.getByLabelText("Preview import"));
    await waitFor(() => expect(screen.getByLabelText("Import devices")).toBeInTheDocument());
    await userEvent.click(screen.getByLabelText("Import devices"));
    await waitFor(() => expect(screen.getByText(/Import successful/)).toBeInTheDocument());
  });

  it("permission restriction: VIEWER sees no upload", async () => {
    mockApi([], "VIEWER");
    render(<ImportsPage />);
    await waitFor(() => expect(screen.getByText("Imports")).toBeInTheDocument());
    await waitFor(() => expect(screen.queryByLabelText("Choose device file")).not.toBeInTheDocument());
  });

  it("xlsx file selection shows format in preview", async () => {
    (global as any).fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/auth/me")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ userId: "u1", username: "a", role: "ADMIN" }), text: async () => "{}" });
      }
      if (url.includes("/imports/devices/preview")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ ...previewOk, sourceFileName: "devices.xlsx", sourceFormat: "XLSX", sourceType: "DEVICES_XLSX" }), text: async () => "{}" });
      }
      if (url.includes("/imports/devices")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ importId: "il2", reused: false, status: "SUCCESS", inserted: 75, skipped: 0, failed: 0, conflicts: 0, sourceHash: "cafe" }), text: async () => "{}" });
      }
      if (url.includes("/imports")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [], text: async () => "[]" });
      }
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" });
    });
    render(<ImportsPage />);
    await waitFor(() => expect(screen.getByLabelText("Choose device file")).toBeInTheDocument());
    const input = screen.getByLabelText("Choose device file") as HTMLInputElement;
    expect(input.getAttribute("accept")).toContain(".xlsx");
    await userEvent.upload(input, new File(["PK-fake"], "devices.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    await userEvent.click(screen.getByLabelText("Preview import"));
    await waitFor(() => expect(screen.getAllByText("XLSX", { exact: false }).length).toBeGreaterThan(1));
    expect(screen.getByText(/• XLSX •/)).toBeInTheDocument();
  });

  it("xlsx import posts to same devices endpoint", async () => {
    mockApi([]);
    render(<ImportsPage />);
    await waitFor(() => expect(screen.getByLabelText("Choose device file")).toBeInTheDocument());
    const input = screen.getByLabelText("Choose device file") as HTMLInputElement;
    await userEvent.upload(input, new File(["PK-fake"], "devices.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    await userEvent.click(screen.getByLabelText("Preview import"));
    await waitFor(() => expect(screen.getByLabelText("Import devices")).toBeInTheDocument());
    await userEvent.click(screen.getByLabelText("Import devices"));
    await waitFor(() => expect(screen.getByText(/Import successful/)).toBeInTheDocument());
    const posts = (global as any).fetch.mock.calls.filter((c: any[]) => c[0].includes("/imports/devices") && !c[0].includes("preview"));
    expect(posts.length).toBe(1);
  });
});

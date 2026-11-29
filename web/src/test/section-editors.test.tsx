import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("next/navigation", () => ({
  useParams: vi.fn(() => ({ id: "r1" })),
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/reports/r1",
}));
vi.mock("next/link", () => ({
  default: ({ children, href }: any) => <a href={href}>{children}</a>,
}));

import ReportDetailPage from "@/app/reports/[id]/page";

const reportData = {
  id: "r1", region: "REGION I", area: "LAMPUNG",
  periodStart: "2026-08-21T00:00:00.000Z", periodEnd: "2026-09-20T00:00:00.000Z",
  contractNumber: "c", templateVersion: "t", reportVersion: 1, status: "DRAFT",
  generatedAt: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  reportDevices: [], reportFiles: [],
};
const assemblyData = {
  devicesSnapshot: [{ reportDeviceId: "rd1", aliasRaw: "(REG 1) LAMP_OMM", subscribeNumber: "0000163", serialNumber: "SN1", radioType: "PNC460 UL" }],
  sections: {
    "2.1_preventive_schedules": { rows: [{ reportDeviceId: "rd1", aliasRaw: "(REG 1) LAMP_OMM", plannedCurrent: "09/09/2026", realizedCurrent: null, description: null, plannedNext: null }] },
    "2.2_call_activities": { rows: [{ reportDeviceId: "rd1", aliasRaw: "(REG 1) LAMP_OMM", subscribeNumber: "0000163", durationSeconds: 480, displayValue: "00:08:00", rawDuration: "00:08:00" }], totals: { totalRaw: "00:08:00", totalSeconds: 480 } },
    "2.3_device_managements": { rows: [{ reportDeviceId: "rd1", aliasRaw: "(REG 1) LAMP_OMM" }] },
    "2.4_preventive_inspections": { rows: [{ reportDeviceId: "rd1", aliasRaw: "(REG 1) LAMP_OMM", softwareOs: "O" }] },
    "2.5_corrective_maintenances": { rows: [] },
    "2.6_schedule_realization": { sharepoint: { url: null } },
    "2.7_evidences": { rows: [] },
  },
};
const sectionBundle = {
  schedules: [], durations: [], managements: [], inspections: [],
  corrective: [], scheduleLink: null, evidences: [],
};

function mockAll() {
  (global as any).fetch = vi.fn().mockImplementation((url: string) => {
    if (url.includes("/auth/me")) {
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ userId: "u1", username: "a", role: "ADMIN" }), text: async () => "{}" });
    }
    if (url.includes("/sections")) {
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => sectionBundle, text: async () => "{}" });
    }
    if (url.includes("/assembly")) {
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => assemblyData, text: async () => "{}" });
    }
    if (url.includes("/files")) {
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [], text: async () => "[]" });
    }
    if (url.includes("/attachments/permit")) {
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [], text: async () => "[]" });
    }
    if (url.includes("/reports/r1")) {
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => reportData, text: async () => JSON.stringify(reportData) });
    }
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" });
  });
}

describe("PLAN T — Section editors UI", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("renders 2.1 date pickers with DD/MM/YYYY-backed values", async () => {
    mockAll();
    render(<ReportDetailPage />);
    await waitFor(() => expect(screen.getByText("Section 2.1 — Preventive Schedule")).toBeInTheDocument());
    const input = screen.getByLabelText("Planned current (REG 1) LAMP_OMM") as HTMLInputElement;
    expect(input.type).toBe("date");
    expect(input.value).toBe("2026-09-09");
    const desc = screen.getByLabelText("Description (REG 1) LAMP_OMM") as HTMLTextAreaElement;
    expect(desc.tagName).toBe("TEXTAREA");
  });

  it("renders 2.2 HH:MM:SS inputs + single authoritative total", async () => {
    mockAll();
    render(<ReportDetailPage />);
    await waitFor(() => expect(screen.getByText("Section 2.2 — Call Duration")).toBeInTheDocument());
    expect(screen.getByTestId("call-total").textContent).toContain("00:08:00");
    expect(screen.getByTestId("call-total").textContent).toContain("0 Jam 8 Menit 0 Detik");
    const hInput = screen.getByLabelText("Hours (REG 1) LAMP_OMM") as HTMLInputElement;
    const mInput = screen.getByLabelText("Minutes (REG 1) LAMP_OMM") as HTMLInputElement;
    const sInput = screen.getByLabelText("Seconds (REG 1) LAMP_OMM") as HTMLInputElement;
    expect(hInput.value).toBe("00");
    expect(mInput.value).toBe("08");
    expect(sInput.value).toBe("00");
    expect(screen.getAllByText("0000163").length).toBeGreaterThan(0);
  });

  it("validates 2.2 on blur/save, supports >=100 hours, and does not show error during typing", async () => {
    mockAll();
    render(<ReportDetailPage />);
    await waitFor(() => expect(screen.getByText("Section 2.2 — Call Duration")).toBeInTheDocument());
    const hInput = screen.getByLabelText("Hours (REG 1) LAMP_OMM") as HTMLInputElement;
    const mInput = screen.getByLabelText("Minutes (REG 1) LAMP_OMM") as HTMLInputElement;
    const sInput = screen.getByLabelText("Seconds (REG 1) LAMP_OMM") as HTMLInputElement;

    // Typing invalid minute does not show error immediately
    fireEvent.change(mInput, { target: { value: "75" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    // Trigger blur on input group - error should appear
    fireEvent.blur(mInput);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Enter a valid duration in HH:MM:SS. Hours must be 0 or greater; minutes and seconds must be 00–59.");

    // User input is preserved on failure
    expect(mInput.value).toBe("75");

    // Correct to valid value with 100+ hours
    fireEvent.change(hInput, { target: { value: "100" } });
    fireEvent.change(mInput, { target: { value: "00" } });
    fireEvent.change(sInput, { target: { value: "00" } });
    // Error is cleared when user edits
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("renders 2.3 typed controls and 2.4 O/N controls", async () => {
    mockAll();
    render(<ReportDetailPage />);
    await waitFor(() => expect(screen.getByText("Section 2.3 — Device Management")).toBeInTheDocument());
    expect(screen.getByText("Section 2.4 — Preventive Inspection (O/N)")).toBeInTheDocument();
    expect(screen.getByLabelText("Compiring Usage WiFi (REG 1) LAMP_OMM").tagName).toBe("SELECT");
    expect(screen.getByLabelText("Compiring Usage GSM (REG 1) LAMP_OMM").tagName).toBe("SELECT");
    expect(screen.getByLabelText("GSM 80% quota (REG 1) LAMP_OMM").tagName).toBe("SELECT");
    const batt = screen.getByLabelText("Battery Level (%) (REG 1) LAMP_OMM") as HTMLInputElement;
    expect(batt.type).toBe("number");
  });

  it("new report form shows read-only title and area select", async () => {
    const { default: NewReportPage } = await import("@/app/reports/new/page");
    const { render: render2, screen: screen2 } = await import("@testing-library/react");
    const areaList = [
      { id: "area-lampung", code: "LAMPUNG", name: "LAMPUNG", region: "REGION I" },
      { id: "area-medan", code: "MEDAN", name: "MEDAN", region: "REGION I" },
    ];
    (global as any).fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/areas")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => areaList, text: async () => "[]" });
      }
      if (url.includes("/templates/active")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ templateId: "t", templateName: "T", templateVersion: "2.0.0", templateHash: "h", shortHash: "h" }), text: async () => "{}" });
      }
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" });
    });
    render2(<NewReportPage />);
    await screen2.findByLabelText("Select area");
    const title = screen2.getByLabelText("Judul Report") as HTMLInputElement;
    expect(title.value).toBe("Monthly Report Region 1");
    expect(title.readOnly).toBe(true);
  });

  it("2.7 shows three independent slots with thumbnails and Ganti", async () => {
    const bundleWithEv = {
      ...sectionBundle,
      evidences: [
        { id: "e1", reportDeviceId: "rd1", evidenceType: "BATTERY", fileName: "b.png" },
        { id: "e2", reportDeviceId: "rd1", evidenceType: "WLAN", fileName: "w.png" },
      ],
    };
    (global as any).fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/auth/me")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ userId: "u1", username: "a", role: "ADMIN" }), text: async () => "{}" });
      }
      if (url.includes("/sections")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => bundleWithEv, text: async () => "{}" });
      }
      if (url.includes("/assembly")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => assemblyData, text: async () => "{}" });
      }
      if (url.includes("/files")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [], text: async () => "[]" });
      }
      if (url.includes("/reports/r1")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => reportData, text: async () => JSON.stringify(reportData) });
      }
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" });
    });
    render(<ReportDetailPage />);
    await waitFor(() => expect(screen.getByText("Section 2.7 — Evidence Photos")).toBeInTheDocument());
    expect(screen.getByLabelText("BATTERY evidence (REG 1) LAMP_OMM")).toBeInTheDocument();
    expect(screen.getByLabelText("WLAN DATA USAGE evidence (REG 1) LAMP_OMM")).toBeInTheDocument();
    expect(screen.getByLabelText("GSM DATA USAGE evidence (REG 1) LAMP_OMM")).toBeInTheDocument();
    expect(screen.getAllByRole("img").length).toBe(2);
    expect(screen.getByLabelText("BATTERY slot 1 file (REG 1) LAMP_OMM")).toBeInTheDocument();
  });

  it("2.7 renders evidence slots for every supplied device (no 13-device cap)", async () => {
    const many = Array.from({ length: 15 }, (_, i) => ({
      reportDeviceId: `rd${i + 1}`,
      aliasRaw: `(REG 1) MEDAN_EV${String(i + 1).padStart(2, "0")}`,
      subscribeNumber: String(300 + i).padStart(7, "0"),
      serialNumber: `SN${i + 1}`,
      radioType: "PNC460 UL",
    }));
    const assemblyMany = {
      ...assemblyData,
      devicesSnapshot: many,
      sections: {
        ...assemblyData.sections,
        "2.7_evidences": { rows: [] },
      },
    };
    vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => {
      if (url.includes("/auth/me")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ userId: "u1", username: "a", role: "ADMIN" }), text: async () => "{}" });
      }
      if (url.includes("/assembly")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => assemblyMany, text: async () => "{}" });
      }
      if (url.includes("/sections")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => sectionBundle, text: async () => "{}" });
      }
      if (url.includes("/files")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [], text: async () => "[]" });
      }
      if (url.includes("/reports/r1")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => reportData, text: async () => JSON.stringify(reportData) });
      }
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" });
    }));
    render(<ReportDetailPage />);
    await waitFor(() => expect(screen.getByText("Section 2.7 — Evidence Photos")).toBeInTheDocument());

    // Every supplied device must expose its battery/WLAN/GSM slots (uncapped).
    for (const d of many) {
      expect(screen.getByLabelText(`BATTERY evidence ${d.aliasRaw}`)).toBeInTheDocument();
      expect(screen.getByLabelText(`WLAN DATA USAGE evidence ${d.aliasRaw}`)).toBeInTheDocument();
      expect(screen.getByLabelText(`GSM DATA USAGE evidence ${d.aliasRaw}`)).toBeInTheDocument();
    }
    // 15 devices x 3 categories x 2 slots = 90 file inputs; would be 78 if capped at 13.
    expect(screen.getAllByLabelText(/ slot \d file \(REG 1\) MEDAN_EV/).length).toBe(90);
  });

  it("VIEWER sees no edit controls", async () => {
    (global as any).fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/auth/me")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ userId: "u9", username: "v", role: "VIEWER" }), text: async () => "{}" });
      }
      if (url.includes("/sections")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => sectionBundle, text: async () => "{}" });
      }
      if (url.includes("/assembly")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => assemblyData, text: async () => "{}" });
      }
      if (url.includes("/files")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [], text: async () => "[]" });
      }
      if (url.includes("/reports/r1")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => reportData, text: async () => JSON.stringify(reportData) });
      }
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" });
    });
    render(<ReportDetailPage />);
    await waitFor(() => expect(screen.getByText("Section 2.1 — Preventive Schedule")).toBeInTheDocument());
    const input = screen.getByLabelText("Planned current (REG 1) LAMP_OMM") as HTMLInputElement;
    expect(input.disabled).toBe(true);
    expect(screen.queryByText("Save", { exact: false })).not.toBeInTheDocument();
  });
});

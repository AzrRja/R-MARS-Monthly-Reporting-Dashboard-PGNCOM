import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("next/navigation", () => ({
  useParams: vi.fn(() => ({})),
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/reports/new",
}));
vi.mock("next/link", () => ({
  default: ({ children, href }: any) => <a href={href}>{children}</a>,
}));

import NewReportPage from "@/app/reports/new/page";

const templateMeta = {
  templateId: "monthly-report-region1-lampung",
  templateName: "Monthly Report Region I Area Lampung",
  templateVersion: "2026.09",
  templateHash: "e3d541a0f9eae3394c738c70e48a54c934760c93f1b757ded1eebcf58c9b187b",
  shortHash: "e3d541a0...b187b",
};

describe("PLAN T.2 — Report creation form", () => {
  beforeEach(() => vi.restoreAllMocks());

  const areaList = [
    { id: "area-lampung", code: "LAMPUNG", name: "LAMPUNG", region: "REGION I" },
    { id: "area-medan", code: "MEDAN", name: "MEDAN", region: "REGION I" },
  ];

  function mockApi() {
    (global as any).fetch = vi.fn().mockImplementation((url: string, init?: any) => {
      if (url.includes("/areas")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => areaList, text: async () => "[]" });
      }
      if (url.includes("/templates/active")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => templateMeta, text: async () => "{}" });
      }
      if (url.includes("/reports") && init?.method === "POST") {
        const body = JSON.parse(init.body);
        expect(body.templateVersion).toBeUndefined();
        expect(body.contractNumber).toBe("061200.PK/HK.02/OMM/2024");
        return Promise.resolve({ ok: true, status: 201, headers: { get: () => "application/json" }, json: async () => ({ id: "r9" }), text: async () => "{}" });
      }
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" });
    });
  }

  it("date pickers send ISO dates, template is read-only, no editable hash input", async () => {
    mockApi();
    render(<NewReportPage />);
    await waitFor(() => expect(screen.getByText("Monthly Report Region I Area Lampung")).toBeInTheDocument());
    const start = screen.getByLabelText("Period start") as HTMLInputElement;
    const end = screen.getByLabelText("Period end") as HTMLInputElement;
    expect(start.type).toBe("date");
    expect(end.type).toBe("date");
    expect(start.value).toBe("2026-08-21");
    expect(end.value).toBe("2026-09-20");
    expect(screen.queryByLabelText(/templateVersion/i)).not.toBeInTheDocument();
    expect(screen.getByText("SHA-256 e3d541a0...b187b", { exact: false })).toBeInTheDocument();
  });

  it("segmented contract combines to canonical value on submit", async () => {
    mockApi();
    render(<NewReportPage />);
    await waitFor(() => expect(screen.getByText("Monthly Report Region I Area Lampung")).toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: /create report/i }));
    await waitFor(() => {
      const posts = (global as any).fetch.mock.calls.filter((c: any[]) => c[0].includes("/reports") && c[1]?.method === "POST");
      expect(posts.length).toBe(1);
    });
  });

  it("title is read-only Monthly Report Region 1, never user-typed", async () => {
    mockApi();
    render(<NewReportPage />);
    await waitFor(() => expect(screen.getByLabelText("Judul Report")).toBeInTheDocument());
    const title = screen.getByLabelText("Judul Report") as HTMLInputElement;
    expect(title.value).toBe("Monthly Report Region 1");
    expect(title.readOnly).toBe(true);
  });

  it("period end before start blocks submit", async () => {
    mockApi();
    render(<NewReportPage />);
    await waitFor(() => expect(screen.getByText("Monthly Report Region I Area Lampung")).toBeInTheDocument());
    const end = screen.getByLabelText("Period end") as HTMLInputElement;
    await userEvent.clear(end);
    await userEvent.type(end, "2026-08-01");
    expect(screen.getByRole("button", { name: /create report/i })).toBeDisabled();
  });

  it("area dropdown lists database areas and persists selection", async () => {
    mockApi();
    render(<NewReportPage />);
    await waitFor(() => expect(screen.getByLabelText("Select area")).toBeInTheDocument());
    const sel = screen.getByLabelText("Select area") as HTMLSelectElement;
    expect(sel.options.length).toBe(2);
    expect(sel.value).toBe("LAMPUNG");
    await userEvent.selectOptions(sel, "MEDAN");
    expect(sel.value).toBe("MEDAN");
    await userEvent.click(screen.getByRole("button", { name: /create report/i }));
    await waitFor(() => {
      const posts = (global as any).fetch.mock.calls.filter((c: any[]) => c[0].endsWith("/reports") && c[1]?.method === "POST");
      expect(posts.length).toBe(1);
      expect(JSON.parse(posts[0][1].body).area).toBe("MEDAN");
    });
  });
});

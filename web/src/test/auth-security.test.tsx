import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
});

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useParams: vi.fn(() => ({ id: "r1" })),
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/login",
}));
vi.mock("next/link", () => ({
  default: ({ children, href }: any) => <a href={href}>{children}</a>,
}));

import LoginPage from "@/app/login/page";
import ReportsPage from "@/app/reports/page";
import ReportDetailPage from "@/app/reports/[id]/page";
import { roleCan } from "@/lib/api/auth";

describe("PLAN N — Frontend Security Tests", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockPush.mockReset();
  });

  it("19. unauthenticated redirect to login (auth failure redirects to /login)", async () => {
    (global as any).fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/auth/me")) {
        return Promise.resolve({ ok: false, status: 401, statusText: "Unauthorized", text: async () => "Unauthorized" });
      }
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [], text: async () => "[]" });
    });
    render(<ReportsPage />);
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/login");
    });
  });

  it("20. VIEWER does not see privileged actions (no create, no generate button)", async () => {
    const reportData = {
      id: "r1", region: "REGION I", area: "LAMPUNG",
      periodStart: "2026-08-21T00:00:00.000Z", periodEnd: "2026-09-20T00:00:00.000Z",
      contractNumber: "061200", templateVersion: "e3d541a0", reportVersion: 1,
      status: "DRAFT", generatedAt: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      reportDevices: [], reportFiles: [],
    };
    (global as any).fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/auth/me")) {
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ userId: "u1", username: "viewer1", role: "VIEWER" }), text: async () => "{}" });
      }
      if (url.includes("/assembly")) return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ devicesSnapshot: [] }), text: async () => "{}" });
      if (url.includes("/files")) return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [], text: async () => "[]" });
      if (url.includes("/reports/r1")) return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => reportData, text: async () => JSON.stringify(reportData) });
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => [], text: async () => "[]" });
    });

    render(<ReportDetailPage />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Monthly Report Region 1" })).toBeInTheDocument());
    expect(screen.getByText(/Area LAMPUNG/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Generate DOCX")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Validate report")).not.toBeInTheDocument();
  });

  it("21. authenticated user submits login form & redirects to dashboard", async () => {
    (global as any).fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/auth/login")) {
        return Promise.resolve({
          ok: true, status: 200, headers: { get: () => "application/json" },
          json: async () => ({ accessToken: "jwt-test", user: { id: "u1", username: "admin", role: "ADMIN" } }),
          text: async () => "{}",
        });
      }
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" });
    });

    render(<LoginPage />);
    const userInput = screen.getByLabelText("Username");
    const passInput = screen.getByLabelText("Password");
    const submitBtn = screen.getByRole("button", { name: /sign in/i });

    await userEvent.type(userInput, "admin");
    await userEvent.type(passInput, "password123");
    await userEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/dashboard");
    });
  });

  it("roleCan helper returns correct RBAC matrix", () => {
    expect(roleCan("ADMIN", "generate")).toBe(true);
    expect(roleCan("ADMIN", "validate")).toBe(true);
    expect(roleCan("ADMIN", "import")).toBe(true);
    expect(roleCan("ADMIN", "archive")).toBe(true);
    expect(roleCan("ADMIN", "create")).toBe(true);

    expect(roleCan("PIC", "generate")).toBe(true);
    expect(roleCan("PIC", "validate")).toBe(true);
    expect(roleCan("PIC", "import")).toBe(false);
    expect(roleCan("PIC", "archive")).toBe(false);
    expect(roleCan("PIC", "create")).toBe(false);

    expect(roleCan("VIEWER", "generate")).toBe(false);
    expect(roleCan("VIEWER", "validate")).toBe(false);
    expect(roleCan("VIEWER", "import")).toBe(false);
    expect(roleCan("VIEWER", "archive")).toBe(false);
    expect(roleCan("VIEWER", "create")).toBe(false);
  });
});

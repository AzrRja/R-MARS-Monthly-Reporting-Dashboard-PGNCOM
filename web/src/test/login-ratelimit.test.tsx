import { describe, it, expect, vi, beforeEach, afterEach, beforeAll } from "vitest";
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

vi.mock("next/navigation", () => ({
  useParams: vi.fn(() => ({ id: "r1" })),
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/login",
}));
vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

import LoginPage from "@/app/login/page";

function mockLogin429(retryAfter: number | null) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
    ok: false,
    status: 429,
    statusText: "Too Many Requests",
    headers: { get: (h: string) => (h === "Retry-After" ? (retryAfter === null ? null : String(retryAfter)) : null) },
    text: async () => JSON.stringify({ statusCode: 429, code: "RATE_LIMITED", message: "ThrottlerException: Too Many Requests", retryAfter }),
  }));
}

async function submitLogin() {
  await userEvent.type(screen.getByLabelText("Username"), "uat_admin");
  await userEvent.type(screen.getByLabelText("Password"), "Uat-Pass-123");
  await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
}

describe("Login rate-limit UX", () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => vi.unstubAllGlobals());

  it("429 shows countdown, disables Sign In, then re-enables after expiry", async () => {
    mockLogin429(2);
    render(<LoginPage />);
    await submitLogin();

    const countdown = await screen.findByTestId("rate-limit-countdown", undefined, { timeout: 4000 });
    expect(countdown.textContent).toContain("2");

    const btn = screen.getByRole("button", { name: /sign in|tunggu/i }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(btn.textContent).toMatch(/Tunggu/);

    await waitFor(() => expect(screen.queryByTestId("rate-limit-countdown")).not.toBeInTheDocument(), { timeout: 8000 });

    const btnAfter = screen.getByRole("button", { name: /sign in|tunggu/i }) as HTMLButtonElement;
    expect(btnAfter.disabled).toBe(false);
    expect(btnAfter.textContent).toMatch(/Sign in/);
  }, 15000);

  it("429 without Retry-After still blocks and shows a countdown fallback", async () => {
    mockLogin429(null);
    render(<LoginPage />);
    await submitLogin();

    await screen.findByTestId("rate-limit-countdown", undefined, { timeout: 4000 });
    const btn = screen.getByRole("button", { name: /sign in|tunggu/i }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  }, 10000);

  it("non-429 error keeps the legacy alert UX (no countdown)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: "Unauthorized",
      headers: { get: () => null },
      text: async () => JSON.stringify({ message: "Invalid credentials" }),
    }));
    render(<LoginPage />);
    await submitLogin();

    const alert = await screen.findByRole("alert", undefined, { timeout: 4000 });
    expect(alert.textContent).toContain("401");
    expect(alert.textContent).toContain("Invalid credentials");
    expect(screen.queryByTestId("rate-limit-countdown")).not.toBeInTheDocument();
    const btn = screen.getByRole("button", { name: /sign in|tunggu/i }) as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
  }, 10000);
});

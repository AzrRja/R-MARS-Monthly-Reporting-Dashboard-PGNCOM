import { describe, it, expect, vi, beforeAll } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

vi.mock("motion/react", () => {
  const React = require("react");
  const handler = {
    get: (_target: any, prop: string) => {
      if (prop === "__esModule") return true;
      return React.forwardRef((props: any, ref: any) => {
        const { initial, animate, transition, variants, whileHover, whileTap, ...rest } = props;
        return React.createElement(prop, { ...rest, ref });
      });
    },
  };
  const motionProxy = new Proxy({}, handler);
  return {
    motion: motionProxy,
    useInView: () => true,
    AnimatePresence: ({ children }: any) => React.createElement(React.Fragment, null, children),
  };
});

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

vi.mock("next/link", () => ({
  default: ({ children, href, onClick }: any) => <a href={href} onClick={onClick}>{children}</a>,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import LandingPage from "@/app/page";

describe("Landing Page", () => {
  it("renders the main heading", () => {
    render(<LandingPage />);
    expect(screen.getByRole("heading", { level: 1, name: /reporting workflows/i })).toBeInTheDocument();
  });

  it("contains primary CTA linking to /login", () => {
    render(<LandingPage />);
    const cta = screen.getAllByRole("link", { name: /sign in|get started/i });
    expect(cta.length).toBeGreaterThanOrEqual(1);
    expect(cta[0]).toHaveAttribute("href", "/login");
  });

  it("renders capability cards", () => {
    render(<LandingPage />);
    expect(screen.getByText(/Monthly Report Generation/i)).toBeInTheDocument();
    expect(screen.getByText(/Device Management/i)).toBeInTheDocument();
    expect(screen.getByText(/Import & Data Review/i)).toBeInTheDocument();
    expect(screen.getByText(/Evidence & Compliance/i)).toBeInTheDocument();
  });

  it("renders workflow steps", () => {
    render(<LandingPage />);
    expect(screen.getByText(/Create a Report Period/i)).toBeInTheDocument();
    expect(screen.getByText(/Enter Monthly Data/i)).toBeInTheDocument();
    expect(screen.getByText(/Validate & Generate/i)).toBeInTheDocument();
  });

  it("renders security section", () => {
    render(<LandingPage />);
    expect(screen.getByText(/Designed for authorized access/i)).toBeInTheDocument();
  });

  it("does not contain protected operational data", () => {
    render(<LandingPage />);
    const html = document.body.innerHTML;
    expect(html).not.toMatch(/serial number/i);
    expect(html).not.toMatch(/subscribe number/i);
    expect(html).not.toMatch(/imei/i);
    expect(html).not.toMatch(/gsm usage/i);
    expect(html).not.toMatch(/wifi usage/i);
    expect(html).not.toMatch(/battery level/i);
  });

  it("has proper heading hierarchy", () => {
    render(<LandingPage />);
    const h1 = screen.getAllByRole("heading", { level: 1 });
    expect(h1).toHaveLength(1);
    const h2s = screen.getAllByRole("heading", { level: 2 });
    expect(h2s.length).toBeGreaterThanOrEqual(3);
  });

  it("includes navigation links", () => {
    render(<LandingPage />);
    expect(screen.getByRole("link", { name: /capabilities/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /workflow/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /security/i })).toBeInTheDocument();
  });

  it("footer contains product name", () => {
    render(<LandingPage />);
    expect(screen.getByText(/Regional Maintenance/i)).toBeInTheDocument();
  });

  it("mobile menu button has correct aria attributes when closed", () => {
    render(<LandingPage />);
    const btn = screen.getByRole("button", { name: /open menu/i });
    expect(btn).toHaveAttribute("aria-expanded", "false");
    expect(btn).toHaveAttribute("aria-controls", "mobile-nav");
  });

  it("mobile menu opens on button click and updates aria-expanded", () => {
    render(<LandingPage />);
    const btn = screen.getByRole("button", { name: /open menu/i });
    fireEvent.click(btn);
    expect(btn).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("navigation", { name: /mobile/i })).toBeInTheDocument();
  });

  it("mobile menu closes on Escape key", () => {
    render(<LandingPage />);
    const btn = screen.getByRole("button", { name: /open menu/i });
    fireEvent.click(btn);
    expect(btn).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(btn).toHaveAttribute("aria-expanded", "false");
  });

  it("mobile menu link click closes the menu", () => {
    render(<LandingPage />);
    const btn = screen.getByRole("button", { name: /open menu/i });
    fireEvent.click(btn);
    const mobileLink = screen.getByRole("navigation", { name: /mobile/i }).querySelector('a[href="#capabilities"]');
    expect(mobileLink).toBeTruthy();
    fireEvent.click(mobileLink!);
    expect(btn).toHaveAttribute("aria-expanded", "false");
  });
});

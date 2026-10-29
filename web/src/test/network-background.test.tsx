import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render } from "@testing-library/react";
import { NetworkBackground } from "@/components/background/NetworkBackground";

describe("NetworkBackground", () => {
  beforeEach(() => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: () => false,
      }),
    });

    Object.defineProperty(window, "ResizeObserver", {
      writable: true,
      value: class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    });

    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      return setTimeout(cb, 0) as unknown as number;
    });

    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      clearTimeout(id);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders a canvas element with aria-hidden", () => {
    const { container } = render(<NetworkBackground />);
    const canvas = container.querySelector("canvas");
    expect(canvas).toBeTruthy();
    expect(canvas?.getAttribute("aria-hidden")).toBe("true");
  });

  it("has pointer-events-none class", () => {
    const { container } = render(<NetworkBackground />);
    const canvas = container.querySelector("canvas");
    expect(canvas?.className).toContain("pointer-events-none");
  });

  it("applies custom className", () => {
    const { container } = render(<NetworkBackground className="custom-class" />);
    const canvas = container.querySelector("canvas");
    expect(canvas?.className).toContain("custom-class");
  });

  it("cleans up on unmount without errors", () => {
    const { unmount } = render(<NetworkBackground />);
    expect(() => unmount()).not.toThrow();
  });

  it("renders without errors when reduced motion is preferred", () => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => ({
        matches: query === "(prefers-reduced-motion: reduce)",
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: () => false,
      }),
    });

    const { container } = render(<NetworkBackground />);
    const canvas = container.querySelector("canvas");
    expect(canvas).toBeTruthy();
  });
});

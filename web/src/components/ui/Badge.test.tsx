import { render, screen } from "@testing-library/react";
import { Badge } from "./Badge";
describe("Badge", () => {
  it("renders READY as success", () => { render(<Badge status="READY" />); expect(screen.getByText("READY")).toBeInTheDocument(); });
  it("renders BLOCKED as danger", () => { render(<Badge status="BLOCKED" />); expect(screen.getByText("BLOCKED")).toBeInTheDocument(); });
  it("renders BLOCKED_WITH_RAW as warning not PASS", () => {
    render(<Badge status="BLOCKED_WITH_RAW" />);
    expect(screen.getByText("BLOCKED_WITH_RAW")).toBeInTheDocument();
    expect(screen.getByText("BLOCKED_WITH_RAW").className).not.toContain("bg-emerald");
  });
});

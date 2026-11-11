import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DevicesPage from "@/app/devices/page";

const mockDevices = [
  {
    id: "dev-1",
    aliasRaw: "(REG 1) LAMP_OMM",
    location: "Lampung",
    radioType: "PNC460 UL",
    serialNumber: "23N07A0001",
    subscribeNumber: "0000163",
    gsmNumber: "0811800001",
    imei1: "864700000000001",
    imei2: "-",
    condition: "BAIK",
  },
];

describe("DevicesPage — Tambah Device", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders 'Tambah Device' button and opens modal", async () => {
    (global as any).fetch = vi.fn().mockImplementation((url: string, opts: any) => {
      return Promise.resolve({
        ok: true,
        status: 200,
        headers: { get: () => "application/json" },
        json: async () => mockDevices,
        text: async () => JSON.stringify(mockDevices),
      } as any);
    });

    render(<DevicesPage />);
    await waitFor(() => expect(screen.getByText("(REG 1) LAMP_OMM")).toBeInTheDocument());

    const addBtn = screen.getByRole("button", { name: /tambah device/i });
    expect(addBtn).toBeInTheDocument();

    await userEvent.click(addBtn);

    expect(screen.getByText("Tambah Device Baru")).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Contoh: \(REG 1\) LAMP_SECURITY-3/i)).toBeInTheDocument();
  });

  it("submits new device form successfully and refreshes list", async () => {
    let created = false;
    (global as any).fetch = vi.fn().mockImplementation((url: string, opts: any) => {
      if (opts?.method === "POST" && url.includes("/devices")) {
        created = true;
        return Promise.resolve({
          ok: true,
          status: 201,
          headers: { get: () => "application/json" },
          json: async () => ({ id: "dev-2", aliasRaw: "(REG 1) LAMP_SECURITY-3" }),
          text: async () => JSON.stringify({ id: "dev-2", aliasRaw: "(REG 1) LAMP_SECURITY-3" }),
        } as any);
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        headers: { get: () => "application/json" },
        json: async () => mockDevices,
        text: async () => JSON.stringify(mockDevices),
      } as any);
    });

    render(<DevicesPage />);
    await waitFor(() => expect(screen.getByText("(REG 1) LAMP_OMM")).toBeInTheDocument());

    await userEvent.click(screen.getByRole("button", { name: /tambah device/i }));

    const aliasInput = screen.getByPlaceholderText(/Contoh: \(REG 1\) LAMP_SECURITY-3/i);
    const subInput = screen.getByPlaceholderText(/Contoh: 0000176/i);
    const snInput = screen.getByPlaceholderText(/Contoh: 23N07A0045/i);

    await userEvent.type(aliasInput, "(REG 1) LAMP_SECURITY-3");
    await userEvent.type(subInput, "0000176");
    await userEvent.type(snInput, "23N07A0045");

    const submitBtn = screen.getByRole("button", { name: /simpan perangkat/i });
    await userEvent.click(submitBtn);

    await waitFor(() => expect(created).toBe(true));
  });
});

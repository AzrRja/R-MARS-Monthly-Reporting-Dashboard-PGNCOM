import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/lib/api/imports", () => ({
  attachmentsApi: {
    listPermit: vi.fn(),
    uploadPermit: vi.fn(),
    deletePermit: vi.fn(),
    permitFileUrl: vi.fn((reportId: string, id: string) => `http://localhost:3100/attachments/permit/${id}/file?reportId=${reportId}`),
    downloadPermit: vi.fn(),
  },
}));

import { PermitAttachmentPanel } from "@/components/report/PermitAttachment";
import { attachmentsApi } from "@/lib/api/imports";

const api = attachmentsApi as unknown as {
  listPermit: ReturnType<typeof vi.fn>;
  uploadPermit: ReturnType<typeof vi.fn>;
  deletePermit: ReturnType<typeof vi.fn>;
  permitFileUrl: ReturnType<typeof vi.fn>;
  downloadPermit: ReturnType<typeof vi.fn>;
};

const PNG = { id: "p1", reportId: "r1", fileName: "izin.png", mimeType: "image/png", fileSize: 2048, uploadedBy: "u1", createdAt: "2026-08-01T00:00:00.000Z" };
const PDF = { id: "p2", reportId: "r1", fileName: "izin.pdf", mimeType: "application/pdf", fileSize: 4096, uploadedBy: "u1", createdAt: "2026-08-02T00:00:00.000Z" };

beforeEach(() => {
  vi.clearAllMocks();
  (global as any).URL.createObjectURL = vi.fn(() => "blob:mock");
  (global as any).URL.revokeObjectURL = vi.fn();
  api.downloadPermit.mockResolvedValue(new Blob(["x"], { type: "image/png" }));
});

describe("R-01-4 — Surat Izin Masuk Instalasi panel", () => {
  it("empty state: no attachment shows guidance and an upload control", async () => {
    api.listPermit.mockResolvedValue([]);
    render(<PermitAttachmentPanel reportId="r1" canManage />);
    await waitFor(() => expect(screen.getByText("Belum ada lampiran surat izin.")).toBeInTheDocument());
    expect(screen.getByLabelText("Unggah surat izin")).toBeInTheDocument();
  });

  it("existing attachment: shows filename, actions, and image preview", async () => {
    api.listPermit.mockResolvedValue([PNG]);
    render(<PermitAttachmentPanel reportId="r1" canManage />);
    await waitFor(() => expect(screen.getByText("izin.png")).toBeInTheDocument());
    expect(screen.getByLabelText("Buka izin.png")).toBeInTheDocument();
    expect(screen.getByLabelText("Unduh izin.png")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByAltText("Pratinjau izin.png")).toBeInTheDocument());
  });

  it("PDF attachment: no image element, shows a PDF placeholder", async () => {
    api.listPermit.mockResolvedValue([PDF]);
    render(<PermitAttachmentPanel reportId="r1" canManage />);
    await waitFor(() => expect(screen.getByText("izin.pdf")).toBeInTheDocument());
    expect(screen.queryByAltText("Pratinjau izin.pdf")).toBeNull();
    expect(screen.getByText("PDF")).toBeInTheDocument();
  });

  it("successful upload: posts file and refreshes the list", async () => {
    const seq = [[], [PNG]];
    api.listPermit.mockImplementation(async () => seq.shift() ?? [PNG]);
    api.uploadPermit.mockResolvedValue(PNG);
    render(<PermitAttachmentPanel reportId="r1" canManage />);
    await waitFor(() => expect(screen.getByText("Belum ada lampiran surat izin.")).toBeInTheDocument());

    const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "izin.png", { type: "image/png" });
    await userEvent.upload(screen.getByLabelText("Pilih file surat izin"), file);
    await waitFor(() => expect(api.uploadPermit).toHaveBeenCalledWith("r1", file));
    await waitFor(() => expect(screen.getByText("izin.png")).toBeInTheDocument());
  });

  it("replacement: uploads new then deletes the previous record", async () => {
    const next = { ...PDF, id: "p3", fileName: "izin2.pdf" };
    const seq = [[PDF], [next]];
    api.listPermit.mockImplementation(async () => seq.shift() ?? [next]);
    api.uploadPermit.mockResolvedValue(next);
    api.deletePermit.mockResolvedValue({ deleted: true, id: "p2" });
    render(<PermitAttachmentPanel reportId="r1" canManage />);
    await waitFor(() => expect(screen.getByText("izin.pdf")).toBeInTheDocument());

    const file = new File(["%PDF-1.7"], "izin2.pdf", { type: "application/pdf" });
    await userEvent.upload(screen.getByLabelText("Pilih file surat izin"), file);
    await waitFor(() => expect(api.uploadPermit).toHaveBeenCalled());
    await waitFor(() => expect(api.deletePermit).toHaveBeenCalledWith("p2"));
  });

  it("removal: requires confirmation, then deletes and refreshes", async () => {
    const seq = [[PNG], []];
    api.listPermit.mockImplementation(async () => seq.shift() ?? []);
    api.deletePermit.mockResolvedValue({ deleted: true, id: "p1" });
    render(<PermitAttachmentPanel reportId="r1" canManage />);
    await waitFor(() => expect(screen.getByText("izin.png")).toBeInTheDocument());

    fireEvent.click(screen.getByLabelText("Hapus surat izin"));
    expect(screen.getByText("Hapus lampiran izin?")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Konfirmasi hapus"));
    await waitFor(() => expect(api.deletePermit).toHaveBeenCalledWith("p1"));
    await waitFor(() => expect(screen.getByText("Belum ada lampiran surat izin.")).toBeInTheDocument());
  });

  it("rejects an unsupported format before calling the API", async () => {
    api.listPermit.mockResolvedValue([]);
    render(<PermitAttachmentPanel reportId="r1" canManage />);
    await waitFor(() => expect(screen.getByText("Belum ada lampiran surat izin.")).toBeInTheDocument());

    const gif = new File(["GIF89a"], "x.gif", { type: "image/gif" });
    // fireEvent bypasses the input's `accept` filter so the client-side guard runs.
    fireEvent.change(screen.getByLabelText("Pilih file surat izin"), { target: { files: [gif] } });
    await waitFor(() => expect(screen.getByText("Format tidak didukung. Gunakan PDF, PNG, atau JPEG.")).toBeInTheDocument());
    expect(api.uploadPermit).not.toHaveBeenCalled();
  });

  it("rejects an oversized file before calling the API", async () => {
    api.listPermit.mockResolvedValue([]);
    render(<PermitAttachmentPanel reportId="r1" canManage />);
    await waitFor(() => expect(screen.getByText("Belum ada lampiran surat izin.")).toBeInTheDocument());

    const big = new File([new ArrayBuffer(10 * 1024 * 1024 + 1)], "big.png", { type: "image/png" });
    await userEvent.upload(screen.getByLabelText("Pilih file surat izin"), big);
    await waitFor(() => expect(screen.getByText("Ukuran file melebihi 10MB.")).toBeInTheDocument());
    expect(api.uploadPermit).not.toHaveBeenCalled();
  });

  it("network/API failure on load: shows an error with retry", async () => {
    api.listPermit.mockRejectedValueOnce(new Error("503 Service Unavailable")).mockResolvedValueOnce([]);
    render(<PermitAttachmentPanel reportId="r1" canManage />);
    await waitFor(() => expect(screen.getByText("503 Service Unavailable")).toBeInTheDocument());
    fireEvent.click(screen.getByText("Coba lagi"));
    await waitFor(() => expect(screen.getByText("Belum ada lampiran surat izin.")).toBeInTheDocument());
  });

  it("upload failure: surfaces the server error message and keeps empty state", async () => {
    api.listPermit.mockResolvedValue([]);
    api.uploadPermit.mockRejectedValue(new Error("400 Bad Request: file signature is not PDF/PNG/JPEG"));
    render(<PermitAttachmentPanel reportId="r1" canManage />);
    await waitFor(() => expect(screen.getByText("Belum ada lampiran surat izin.")).toBeInTheDocument());

    const file = new File(["MZ.."], "evil.png", { type: "image/png" });
    await userEvent.upload(screen.getByLabelText("Pilih file surat izin"), file);
    await waitFor(() => expect(screen.getByText(/file signature is not PDF\/PNG\/JPEG/)).toBeInTheDocument());
  });

  it("unauthorized (read-only) role: no upload/remove controls, but view/download remain", async () => {
    api.listPermit.mockResolvedValue([PNG]);
    render(<PermitAttachmentPanel reportId="r1" canManage={false} />);
    await waitFor(() => expect(screen.getByText("izin.png")).toBeInTheDocument());
    expect(screen.queryByLabelText("Ganti surat izin")).toBeNull();
    expect(screen.queryByLabelText("Hapus surat izin")).toBeNull();
    expect(screen.getByLabelText("Unduh izin.png")).toBeInTheDocument();
  });

  it("scopes to the active report and shows empty when the attachment belongs elsewhere", async () => {
    api.listPermit.mockResolvedValue([]);
    render(<PermitAttachmentPanel reportId="r2" canManage />);
    await waitFor(() => expect(api.listPermit).toHaveBeenCalledWith("r2"));
    expect(screen.getByText("Belum ada lampiran surat izin.")).toBeInTheDocument();
    expect(screen.queryByText("izin.png")).toBeNull();
  });

  it("prevents accidental duplicate submissions while an upload is in flight", async () => {
    let resolveUpload: (v: any) => void = () => {};
    api.listPermit.mockResolvedValue([]);
    api.uploadPermit.mockImplementation(() => new Promise((res) => { resolveUpload = res; }));
    render(<PermitAttachmentPanel reportId="r1" canManage />);
    await waitFor(() => expect(screen.getByText("Belum ada lampiran surat izin.")).toBeInTheDocument());

    const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "izin.png", { type: "image/png" });
    await userEvent.upload(screen.getByLabelText("Pilih file surat izin"), file);
    await waitFor(() => expect(screen.getByText("Mengunggah...")).toBeInTheDocument());
    // While busy the trigger is disabled and the input is disabled — a second
    // submission cannot be dispatched; the guard also short-circuits.
    expect(screen.getByLabelText("Unggah surat izin")).toBeDisabled();
    expect(screen.getByLabelText("Pilih file surat izin")).toBeDisabled();
    expect(api.uploadPermit).toHaveBeenCalledTimes(1);
    resolveUpload(PNG);
  });
});

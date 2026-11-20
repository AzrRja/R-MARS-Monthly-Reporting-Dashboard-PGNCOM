"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Calendar, FileText, MapPin, Tag, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { reportsApi, type AreaOption } from "@/lib/api/reports";
import { toast } from "@/components/ui/Toast";
import type { Report } from "@/lib/api/types";

interface EditReportModalProps {
  open: boolean;
  report: Report | null;
  onClose: () => void;
  onSuccess: (updated: Report) => void;
}

export function EditReportModal({ open, report, onClose, onSuccess }: EditReportModalProps) {
  const [title, setTitle] = useState("");
  const [area, setArea] = useState("");
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [contractNumber, setContractNumber] = useState("");
  const [status, setStatus] = useState("DRAFT");
  const [areas, setAreas] = useState<AreaOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !report) return;
    setTitle(report.title || "Monthly Report Region 1");
    setArea(report.area || "");
    setPeriodStart(report.periodStart ? report.periodStart.slice(0, 10) : "");
    setPeriodEnd(report.periodEnd ? report.periodEnd.slice(0, 10) : "");
    setContractNumber(report.contractNumber || "");
    setStatus(report.status || "DRAFT");
    setError(null);

    reportsApi.areas()
      .then(res => setAreas(Array.isArray(res) ? res : []))
      .catch(() => {});
  }, [open, report]);

  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !loading) onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, loading, onClose]);

  if (!open || !report) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!periodStart || !periodEnd) {
      setError("Tanggal mulai dan selesai periode wajib diisi.");
      return;
    }

    if (new Date(periodStart) >= new Date(periodEnd)) {
      setError("Tanggal mulai periode harus lebih awal dari tanggal selesai periode.");
      return;
    }

    setLoading(true);
    try {
      const updated = await reportsApi.update(report!.id, {
        title: title.trim(),
        area,
        periodStart: new Date(periodStart).toISOString(),
        periodEnd: new Date(periodEnd).toISOString(),
        contractNumber: contractNumber.trim() || null,
        status,
      });

      toast.success("Detail laporan berhasil diperbarui!");
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      const msg = err.message || "Gagal memperbarui data laporan.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-report-title"
      onClick={() => { if (!loading) onClose(); }}
    >
      <div
        className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl transition-all"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h2 id="edit-report-title" className="text-base font-semibold text-slate-900">
                Edit Data Laporan
              </h2>
              <p className="text-xs text-slate-500">
                Ubah tanggal periode, nomor kontrak, atau area laporan
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            aria-label="Tutup modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mt-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200">
            {error}
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Judul Laporan */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Judul Laporan
            </label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
              placeholder="Monthly Report Region 1"
              required
            />
          </div>

          {/* Area & Status Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" /> Area
                </span>
              </label>
              <select
                value={area}
                onChange={e => setArea(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                required
              >
                {areas.length > 0 ? (
                  areas.map(a => (
                    <option key={a.code} value={a.code}>
                      {a.name || a.code}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="LAMPUNG">LAMPUNG</option>
                    <option value="MEDAN">MEDAN</option>
                    <option value="BATAM">BATAM</option>
                    <option value="DUMAI">DUMAI</option>
                    <option value="PALEMBANG">PALEMBANG</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                <span className="flex items-center gap-1">
                  <Tag className="h-3.5 w-3.5 text-slate-400" /> Status
                </span>
              </label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
              >
                <option value="DRAFT">DRAFT</option>
                <option value="REVIEW">REVIEW</option>
                <option value="GENERATED">GENERATED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </div>
          </div>

          {/* Tanggal Periode Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" /> Tanggal Mulai (P-Start)
                </span>
              </label>
              <input
                type="date"
                value={periodStart}
                onChange={e => setPeriodStart(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" /> Tanggal Selesai (P-End)
                </span>
              </label>
              <input
                type="date"
                value={periodEnd}
                onChange={e => setPeriodEnd(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                required
              />
            </div>
          </div>

          {/* Nomor Kontrak */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nomor Kontrak
            </label>
            <input
              type="text"
              value={contractNumber}
              onChange={e => setContractNumber(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none font-mono text-xs"
              placeholder="061200.PK/HK.02/OMM/2024"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Format: segmen1.segmen2/segmen3/... (contoh: 061200.PK/HK.02/OMM/2024)
            </p>
          </div>

          {/* Modal Actions */}
          <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={loading}
            >
              Batal
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={loading}
              className="bg-sky-600 hover:bg-sky-700 text-white"
            >
              <CheckCircle2 className="mr-1.5 h-4 w-4" />
              {loading ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

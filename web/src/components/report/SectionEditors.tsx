"use client";
import { useState, useMemo, useEffect } from "react";
import { Table2, LayoutList, CheckCheck, Save, Calendar, Camera, Sparkles, Search, BatteryCharging, ChevronDown, Radio, Clock, Wifi, Signal, CheckCircle2, ShieldCheck, Wrench, Link2 } from "lucide-react";
import { sectionApi, toInputDate } from "@/lib/api/section-data";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { toast } from "@/components/ui/Toast";
import { SectionNoteCard } from "./SectionNoteCard";

function useSave() {
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function run(fn: () => Promise<unknown>, ok = "Data berhasil disimpan!") {
    setSaving(true); setMsg(null);
    try {
      await fn();
      setMsg(ok);
      toast.success(ok);
    } catch (e: any) {
      const errMsg = e.message || "Gagal menyimpan data";
      setMsg(`Gagal: ${errMsg}`);
      toast.error(errMsg);
    } finally {
      setSaving(false);
    }
  }
  return { saving, msg, run };
}

function handleGridKeyDown(
  e: React.KeyboardEvent<HTMLElement>,
  rowIdx: number,
  colName: string,
  totalRows: number,
  sectionPrefix: string
) {
  if (e.key === "Enter") {
    e.preventDefault();
    const nextRowIdx = e.shiftKey ? rowIdx - 1 : rowIdx + 1;
    if (nextRowIdx >= 0 && nextRowIdx < totalRows) {
      const selector = `[data-grid-sec="${sectionPrefix}"][data-row="${nextRowIdx}"][data-col="${colName}"]`;
      const nextEl = document.querySelector<HTMLElement>(selector);
      if (nextEl) {
        nextEl.focus();
        if (nextEl instanceof HTMLInputElement) {
          nextEl.select();
        }
      }
    }
  }
}

const inputCls = "mt-1 w-full border rounded px-2 py-1 text-sm";
const labelCls = "block text-xs text-slate-600";

export function Section21Editor({ reportId, rows, canEdit, onSaved, note }: { reportId: string; rows: any[]; canEdit: boolean; onSaved: () => void; note?: string }) {
  const [viewMode, setViewMode] = useState<"spreadsheet" | "card">("spreadsheet");
  const [filterText, setFilterText] = useState("");
  const [draft, setDraft] = useState<Record<string, any>>({});
  const [bulkField, setBulkField] = useState<"realizedCurrent" | "plannedCurrent" | "plannedNext">("realizedCurrent");
  const [bulkScope, setBulkScope] = useState<"all" | "range" | "selected">("all");
  const [rangeFrom, setRangeFrom] = useState<number>(1);
  const [rangeTo, setRangeTo] = useState<number>(Math.min(4, rows.length || 1));
  const [selectedDeviceIds, setSelectedDeviceIds] = useState<Set<string>>(new Set());
  const [bulkDate, setBulkDate] = useState<string>("");
  const { saving, msg, run } = useSave();
  const get = (r: any, k: string) => draft[`${r.reportDeviceId}:${k}`] ?? toInputDate(r[k]) ?? "";
  const set = (r: any, k: string, v: string) => setDraft(prev => ({ ...prev, [`${r.reportDeviceId}:${k}`]: v }));

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("card");
    }
  }, []);

  const filteredRows = useMemo(() => {
    if (!filterText.trim()) return rows;
    const q = filterText.toLowerCase();
    return rows.filter((r: any) =>
      (r.aliasRaw && r.aliasRaw.toLowerCase().includes(q)) ||
      (r.subscribeNumber && String(r.subscribeNumber).toLowerCase().includes(q))
    );
  }, [rows, filterText]);

  function applyBulkDate() {
    if (!bulkDate) {
      toast.error("Pilih tanggal terlebih dahulu!");
      return;
    }
    let targetRows: any[] = [];
    if (bulkScope === "all") {
      targetRows = rows;
    } else if (bulkScope === "range") {
      const from = Math.max(1, Math.min(rangeFrom, rows.length));
      const to = Math.max(from, Math.min(rangeTo, rows.length));
      targetRows = rows.slice(from - 1, to);
    } else if (bulkScope === "selected") {
      targetRows = rows.filter(r => selectedDeviceIds.has(r.reportDeviceId));
    }

    if (targetRows.length === 0) {
      toast.error("Tidak ada baris yang dipilih!");
      return;
    }

    const updates: Record<string, any> = {};
    for (const r of targetRows) {
      updates[`${r.reportDeviceId}:${bulkField}`] = bulkDate;
    }
    setDraft(prev => ({ ...prev, ...updates }));
    const labelField = bulkField === "realizedCurrent" ? "Realisasi Berjalan" : bulkField === "plannedCurrent" ? "Rencana Berjalan" : "Rencana Berikutnya";
    toast.success(`Tanggal ${labelField} diterapkan ke ${targetRows.length} baris!`);
  }

  async function handleSaveRow(r: any) {
    await run(() => sectionApi.schedule(reportId, r.reportDeviceId, {
      plannedCurrent: get(r, "plannedCurrent") || null,
      realizedCurrent: get(r, "realizedCurrent") || null,
      description: draft[`${r.reportDeviceId}:description`] ?? r.description ?? null,
      plannedNext: get(r, "plannedNext") || null,
    }).then(onSaved), `Jadwal ${r.aliasRaw} berhasil disimpan!`);
  }

  async function handleSaveAll() {
    for (const r of rows) {
      await sectionApi.schedule(reportId, r.reportDeviceId, {
        plannedCurrent: get(r, "plannedCurrent") || null,
        realizedCurrent: get(r, "realizedCurrent") || null,
        description: draft[`${r.reportDeviceId}:description`] ?? r.description ?? null,
        plannedNext: get(r, "plannedNext") || null,
      });
    }
    onSaved();
  }

  return (
    <Card>
      <CardHeader className="p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Section 2.1 — Preventive Schedule</h2>
            <p className="text-xs text-slate-500">Jadwal rencana dan realisasi pemeliharaan preventif perangkat radio POC.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Cari perangkat..."
                value={filterText}
                onChange={e => setFilterText(e.target.value)}
                className="h-8 pl-8 pr-6 text-xs rounded-lg border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500 w-full sm:w-40 md:w-48"
              />
              {filterText && (
                <button
                  type="button"
                  onClick={() => setFilterText("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold p-1"
                >
                  ×
                </button>
              )}
            </div>
            <div className="flex items-center rounded-lg border bg-slate-100 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("spreadsheet")}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium transition-all ${
                  viewMode === "spreadsheet" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                <span>Spreadsheet</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("card")}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium transition-all ${
                  viewMode === "card" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" />
                <span>Kartu</span>
              </button>
            </div>
            {canEdit && (
              <Button size="sm" disabled={saving} onClick={() => run(handleSaveAll, "Semua jadwal pemeliharaan berhasil disimpan!")} className="h-8 w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-medium">
                <Save className="mr-1.5 h-3.5 w-3.5" />
                Simpan Semua ({rows.length})
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 p-4 sm:p-6 pt-0">
        {canEdit && rows.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:flex-wrap gap-2.5 rounded-xl border border-slate-200 bg-slate-50/90 p-3 text-xs">
            <span className="flex items-center gap-1 font-semibold text-slate-700">
              <Calendar className="h-3.5 w-3.5 text-slate-500" />
              Set Tanggal Seragam:
            </span>

            <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 flex-1">
              <select
                aria-label="Pilih kolom tanggal"
                value={bulkField}
                onChange={e => setBulkField(e.target.value as any)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
              >
                <option value="realizedCurrent">Realisasi Berjalan</option>
                <option value="plannedCurrent">Rencana Berjalan</option>
                <option value="plannedNext">Rencana Berikutnya</option>
              </select>

              <select
                aria-label="Pilih cakupan baris"
                value={bulkScope}
                onChange={e => setBulkScope(e.target.value as any)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
              >
                <option value="all">Semua Baris (1 – {rows.length})</option>
                <option value="range">Rentang Baris</option>
                <option value="selected">Baris Dicentang ({selectedDeviceIds.size} dipilih)</option>
              </select>

              {bulkScope === "range" && (
                <div className="flex items-center gap-1 text-slate-600 bg-white px-2 py-1 rounded-lg border border-slate-300">
                  <span>Baris</span>
                  <input
                    type="number"
                    min={1}
                    max={rows.length}
                    value={rangeFrom}
                    onChange={e => setRangeFrom(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-12 rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-center text-xs font-bold text-slate-800"
                  />
                  <span>s.d.</span>
                  <input
                    type="number"
                    min={1}
                    max={rows.length}
                    value={rangeTo}
                    onChange={e => setRangeTo(Math.max(1, Math.min(rows.length, parseInt(e.target.value) || 1)))}
                    className="w-12 rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-center text-xs font-bold text-slate-800"
                  />
                </div>
              )}

              <input
                type="date"
                aria-label="Input tanggal seragam"
                value={bulkDate}
                onChange={e => setBulkDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
              />

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={applyBulkDate}
                disabled={!bulkDate}
                className="h-8 text-xs bg-white hover:bg-slate-100 font-medium text-slate-800 shadow-2xs w-full sm:w-auto"
              >
                Terapkan Tanggal
              </Button>
            </div>
          </div>
        )}
        {viewMode === "spreadsheet" ? (
          <div className="space-y-1.5">
            <div className="flex sm:hidden items-center justify-between px-1 text-[11px] text-slate-400">
              <span>Geser tabel ke samping untuk melihat semua kolom</span>
              <span>&rarr;</span>
            </div>
            <div className="overflow-x-auto max-h-[70vh] sm:max-h-none rounded-lg border border-slate-200 shadow-2xs overscroll-x-contain">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 font-semibold text-slate-700 sticky top-0 z-30 shadow-xs">
                  <tr>
                    {canEdit && (
                      <th className="px-2 py-2 text-center w-10 sm:w-12 sticky left-0 bg-slate-50 z-30">
                        <input
                          type="checkbox"
                          aria-label="Pilih semua baris"
                          checked={rows.length > 0 && selectedDeviceIds.size === rows.length}
                          onChange={e => {
                            if (e.target.checked) setSelectedDeviceIds(new Set(rows.map(r => r.reportDeviceId)));
                            else setSelectedDeviceIds(new Set());
                          }}
                          className="rounded border-slate-300 cursor-pointer"
                          title="Pilih semua baris"
                        />
                      </th>
                    )}
                    <th className={`px-2.5 sm:px-3 py-2 text-left sticky ${canEdit ? "left-10 sm:left-12" : "left-0"} bg-slate-50 z-30 max-w-[125px] sm:max-w-none shadow-[2px_0_5px_-1px_rgba(0,0,0,0.06)]`}>Perangkat</th>
                    <th className="px-2 py-2 text-center w-36">Rencana Berjalan</th>
                    <th className="px-2 py-2 text-center w-36">Realisasi Berjalan</th>
                    <th className="px-2 py-2 text-left min-w-[150px]">Keterangan</th>
                    <th className="px-2 py-2 text-center w-36">Rencana Berikutnya</th>
                    {canEdit && <th className="px-2 py-2 text-center w-16">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={canEdit ? 7 : 6} className="px-3 py-6 text-center text-xs text-slate-500">
                        Tidak ada perangkat yang cocok dengan pencarian "{filterText}".
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((r: any, idx: number) => (
                      <tr key={r.reportDeviceId} className={`hover:bg-slate-50/80 ${selectedDeviceIds.has(r.reportDeviceId) ? "bg-sky-50/40" : ""}`}>
                        {canEdit && (
                          <td className="px-2 py-2 text-center sticky left-0 bg-white z-20 border-r border-slate-100 text-[11px]">
                            <label className="flex items-center justify-center gap-1 cursor-pointer" title={`Baris #${idx + 1}`}>
                              <input
                                type="checkbox"
                                checked={selectedDeviceIds.has(r.reportDeviceId)}
                                onChange={e => {
                                  const next = new Set(selectedDeviceIds);
                                  if (e.target.checked) next.add(r.reportDeviceId);
                                  else next.delete(r.reportDeviceId);
                                  setSelectedDeviceIds(next);
                                }}
                                className="rounded border-slate-300 cursor-pointer"
                              />
                              <span className="font-mono text-[10px] text-slate-400 font-medium">#{idx + 1}</span>
                            </label>
                          </td>
                        )}
                        <td className={`px-2.5 sm:px-3 py-2 sticky ${canEdit ? "left-10 sm:left-12" : "left-0"} bg-white z-20 border-r border-slate-200 max-w-[125px] sm:max-w-none shadow-[2px_0_5px_-1px_rgba(0,0,0,0.06)]`}>
                          <div className="font-semibold text-slate-900 truncate" title={r.aliasRaw}>{r.aliasRaw}</div>
                          {r.subscribeNumber && <div className="font-mono text-[10px] text-slate-400 truncate">{r.subscribeNumber}</div>}
                        </td>
                        <td className="px-1.5 py-1">
                          <input
                            type="date"
                            disabled={!canEdit}
                            aria-label={`Planned current ${r.aliasRaw}`}
                            data-grid-sec="s21"
                            data-row={idx}
                            data-col="plannedCurrent"
                            value={get(r, "plannedCurrent")}
                            onChange={e => set(r, "plannedCurrent", e.target.value)}
                            onKeyDown={e => handleGridKeyDown(e, idx, "plannedCurrent", filteredRows.length, "s21")}
                            className="w-full border rounded-md px-2 py-1 h-9 sm:h-7 text-xs focus:ring-2 focus:ring-sky-500 focus:bg-sky-50/40 transition-colors"
                          />
                        </td>
                        <td className="px-1.5 py-1">
                          <input
                            type="date"
                            disabled={!canEdit}
                            aria-label={`Realized current ${r.aliasRaw}`}
                            data-grid-sec="s21"
                            data-row={idx}
                            data-col="realizedCurrent"
                            value={get(r, "realizedCurrent")}
                            onChange={e => set(r, "realizedCurrent", e.target.value)}
                            onKeyDown={e => handleGridKeyDown(e, idx, "realizedCurrent", filteredRows.length, "s21")}
                            className="w-full border rounded-md px-2 py-1 h-9 sm:h-7 text-xs focus:ring-2 focus:ring-sky-500 focus:bg-sky-50/40 transition-colors"
                          />
                        </td>
                        <td className="px-1.5 py-1">
                          <textarea
                            disabled={!canEdit}
                            aria-label={`Description ${r.aliasRaw}`}
                            data-grid-sec="s21"
                            data-row={idx}
                            data-col="description"
                            rows={1}
                            value={draft[`${r.reportDeviceId}:description`] ?? r.description ?? ""}
                            onChange={e => set(r, "description", e.target.value)}
                            onKeyDown={e => handleGridKeyDown(e, idx, "description", filteredRows.length, "s21")}
                            className="w-full border rounded-md px-2 py-1 min-h-[36px] sm:min-h-[28px] text-xs resize-none focus:ring-2 focus:ring-sky-500 focus:bg-sky-50/40 transition-colors"
                            placeholder="Keterangan..."
                          />
                        </td>
                        <td className="px-1.5 py-1">
                          <input
                            type="date"
                            disabled={!canEdit}
                            aria-label={`Planned next ${r.aliasRaw}`}
                            data-grid-sec="s21"
                            data-row={idx}
                            data-col="plannedNext"
                            value={get(r, "plannedNext")}
                            onChange={e => set(r, "plannedNext", e.target.value)}
                            onKeyDown={e => handleGridKeyDown(e, idx, "plannedNext", filteredRows.length, "s21")}
                            className="w-full border rounded-md px-2 py-1 h-9 sm:h-7 text-xs focus:ring-2 focus:ring-sky-500 focus:bg-sky-50/40 transition-colors"
                          />
                        </td>
                        {canEdit && (
                          <td className="px-1.5 py-1 text-center">
                            <Button size="sm" variant="outline" disabled={saving} onClick={() => handleSaveRow(r)} className="h-8 sm:h-7 px-2.5 sm:px-2 text-xs sm:text-[11px]">
                              Simpan
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRows.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Tidak ada perangkat yang cocok dengan pencarian "{filterText}".
              </div>
            ) : (
              filteredRows.map((r: any) => (
                <details
                  key={r.reportDeviceId}
                  className="group rounded-xl border border-slate-200/90 bg-white shadow-xs transition-all duration-200 hover:border-slate-300 hover:shadow-sm open:border-sky-300/80 open:ring-1 open:ring-sky-100"
                >
                  <summary className="cursor-pointer p-4 text-sm font-semibold text-slate-800 flex items-center justify-between list-none select-none">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600 border border-sky-100 group-open:bg-sky-600 group-open:text-white transition-colors">
                        <Radio className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 group-hover:text-sky-700 transition-colors leading-tight">
                          {r.aliasRaw}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                          {r.subscribeNumber} {r.radioType ? `• ${r.radioType}` : ""}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {get(r, "realizedCurrent") ? (
                        <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="h-3 w-3" />
                          Realisasi: {get(r, "realizedCurrent")}
                        </span>
                      ) : get(r, "plannedCurrent") ? (
                        <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-sky-50 text-sky-700 border border-sky-200">
                          <Calendar className="h-3 w-3" />
                          Rencana: {get(r, "plannedCurrent")}
                        </span>
                      ) : null}
                      <div className="h-7 w-7 rounded-full flex items-center justify-center text-slate-400 group-hover:text-slate-600 group-hover:bg-slate-100 transition-all">
                        <ChevronDown className="h-4 w-4 transition-transform duration-200 group-open:rotate-180" />
                      </div>
                    </div>
                  </summary>
                  <div className="px-4 pb-4 pt-2 border-t border-slate-100/80 grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-slate-50/30 rounded-b-xl">
                    <label className={labelCls}>
                      <span className="flex items-center gap-1 font-medium text-slate-700">
                        <Calendar className="h-3.5 w-3.5 text-sky-600" />
                        Jadwal Rencana Periode Berjalan
                      </span>
                      <input
                        aria-label={`Planned current ${r.aliasRaw}`}
                        type="date"
                        className="mt-1 w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all"
                        disabled={!canEdit}
                        value={get(r, "plannedCurrent")}
                        onChange={e => set(r, "plannedCurrent", e.target.value)}
                      />
                    </label>
                    <label className={labelCls}>
                      <span className="flex items-center gap-1 font-medium text-slate-700">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        Jadwal Realisasi Periode Berjalan
                      </span>
                      <input
                        aria-label={`Realized current ${r.aliasRaw}`}
                        type="date"
                        className="mt-1 w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                        disabled={!canEdit}
                        value={get(r, "realizedCurrent")}
                        onChange={e => set(r, "realizedCurrent", e.target.value)}
                      />
                    </label>
                    <label className={`${labelCls} sm:col-span-2`}>
                      <span className="font-medium text-slate-700">Keterangan Pemeliharaan</span>
                      <textarea
                        aria-label={`Description ${r.aliasRaw}`}
                        className="mt-1 w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all resize-none"
                        rows={2}
                        disabled={!canEdit}
                        value={draft[`${r.reportDeviceId}:description`] ?? r.description ?? ""}
                        onChange={e => set(r, "description", e.target.value)}
                        placeholder="Contoh: Pemeliharaan rutin POC, kondisi fisik dan jaringan normal..."
                      />
                    </label>
                    <label className={labelCls}>
                      <span className="flex items-center gap-1 font-medium text-slate-700">
                        <Calendar className="h-3.5 w-3.5 text-slate-500" />
                        Jadwal Rencana Periode Berikutnya
                      </span>
                      <input
                        aria-label={`Planned next ${r.aliasRaw}`}
                        type="date"
                        className="mt-1 w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all"
                        disabled={!canEdit}
                        value={get(r, "plannedNext")}
                        onChange={e => set(r, "plannedNext", e.target.value)}
                      />
                    </label>
                    {canEdit && (
                      <div className="sm:col-span-2 pt-1 flex justify-end">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={saving}
                          onClick={() => handleSaveRow(r)}
                          className="w-full sm:w-auto h-8 text-xs font-medium bg-white hover:bg-slate-50 border-slate-300"
                        >
                          <Save className="mr-1.5 h-3.5 w-3.5 text-slate-600" />
                          Simpan Jadwal {r.aliasRaw}
                        </Button>
                      </div>
                    )}
                  </div>
                </details>
              ))
            )}
          </div>
        )}
        {msg && <div role="status" className="text-xs text-slate-600 font-medium">{msg}</div>}

        <div className="mt-4">
          <SectionNoteCard
            reportId={reportId}
            sectionKey="2.1"
            title="Catatan Section 2.1 — Preventive Schedule"
            description="Opsional — default kosong. Catatan atau penjelasan terkait jadwal pemeliharaan berkala perangkat."
            initialNote={note}
            canEdit={canEdit}
            onSaved={onSaved}
          />
        </div>
      </CardContent>
    </Card>
  );
}

import { HMS_RE, parseHMS, formatHMS, validateDurationDraft } from "@/lib/report/duration";
import { MGMT_NUMERIC, MGMT_COMPARATORS, NUMERIC_RE_UI, QUOTA_OPTIONS, PARAMS, EVIDENCE_SLOTS } from "@/lib/report/section-config";

export function Section22Editor({ reportId, rows, total, canEdit, onSaved, note }: { reportId: string; rows: any[]; total: string | null; canEdit: boolean; onSaved: () => void; note?: string }) {
  const [viewMode, setViewMode] = useState<"spreadsheet" | "card">("spreadsheet");
  const [filterText, setFilterText] = useState("");
  const [draft, setDraft] = useState<Record<string, { h: string; m: string; s: string }>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<Record<string, boolean>>({});
  const { saving, msg, run } = useSave();

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("card");
    }
  }, []);

  const filteredRows = useMemo(() => {
    if (!filterText.trim()) return rows;
    const q = filterText.toLowerCase();
    return rows.filter((r: any) =>
      (r.aliasRaw && r.aliasRaw.toLowerCase().includes(q)) ||
      (r.subscribeNumber && String(r.subscribeNumber).toLowerCase().includes(q))
    );
  }, [rows, filterText]);

  const cur = (r: any) => draft[r.reportDeviceId] ?? (() => {
    if (r.displayValue && HMS_RE.test(r.displayValue)) {
      const [hh, mm, ss] = r.displayValue.split(':');
      return { h: hh, m: mm, s: ss };
    }
    if (r.durationSeconds != null) return formatHMS(r.durationSeconds);
    if (r.durationMinutes != null) return formatHMS(r.durationMinutes * 60);
    return { h: '', m: '', s: '' };
  })();

  function onChange(r: any, field: 'h' | 'm' | 's', raw: string) {
    let digits = raw.replace(/\D/g, "");

    if (field === 'h' && digits.length > 4) digits = digits.slice(0, 4);
    if ((field === 'm' || field === 's') && digits.length > 2) digits = digits.slice(0, 2);

    setDraft(prev => {
      const existing = prev[r.reportDeviceId] ?? cur(r);
      return { ...prev, [r.reportDeviceId]: { ...existing, [field]: digits } };
    });
    if (errors[r.reportDeviceId]) {
      setErrors(prev => ({ ...prev, [r.reportDeviceId]: '' }));
    }
  }

  function onBlur(r: any, field: 'h' | 'm' | 's') {
    const current = draft[r.reportDeviceId] ?? cur(r);
    const check = validateDurationDraft(current);
    if (!check.valid) {
      setErrors(prev => ({ ...prev, [r.reportDeviceId]: check.error! }));
    } else {
      setErrors(prev => ({ ...prev, [r.reportDeviceId]: '' }));
      if (!check.empty) {
        setDraft(prev => {
          const existing = prev[r.reportDeviceId] ?? cur(r);
          const v = existing[field];
          if (!v) return prev;
          const padded = v.length === 1 ? '0' + v : v;
          return { ...prev, [r.reportDeviceId]: { ...existing, [field]: padded } };
        });
      }
    }
  }

  function setZero(r: any) {
    setDraft(prev => ({
      ...prev,
      [r.reportDeviceId]: { h: '00', m: '00', s: '00' }
    }));
    if (errors[r.reportDeviceId]) {
      setErrors(prev => ({ ...prev, [r.reportDeviceId]: '' }));
    }
  }

  function handleSetAllZero() {
    const updates: Record<string, { h: string; m: string; s: string }> = {};
    for (const r of rows) {
      updates[r.reportDeviceId] = { h: '00', m: '00', s: '00' };
    }
    setDraft(prev => ({ ...prev, ...updates }));
    toast.info("Semua baris diatur ke 00:00:00. Klik Simpan Semua untuk menyimpan.");
  }

  async function handleSaveRow(r: any) {
    const val = draft[r.reportDeviceId] ?? cur(r);
    const check = validateDurationDraft(val);
    if (!check.valid) {
      setErrors(prev => ({ ...prev, [r.reportDeviceId]: check.error! }));
      return;
    }
    setErrors(prev => ({ ...prev, [r.reportDeviceId]: '' }));
    setSavingId(prev => ({ ...prev, [r.reportDeviceId]: true }));
    try {
      if (check.empty) {
        await sectionApi.duration(reportId, r.reportDeviceId, { duration: null, durationSeconds: null });
      } else {
        const hPad = val.h.length === 1 ? '0' + val.h : val.h;
        const mPad = val.m.padStart(2, '0');
        const sPad = val.s.padStart(2, '0');
        const hms = `${hPad}:${mPad}:${sPad}`;
        const secs = parseHMS(val.h, val.m, val.s);
        await sectionApi.duration(reportId, r.reportDeviceId, { duration: hms, durationSeconds: secs });
      }
      onSaved();
    } catch (e: any) {
      setErrors(prev => ({ ...prev, [r.reportDeviceId]: `Gagal: ${e.message}` }));
    } finally {
      setSavingId(prev => ({ ...prev, [r.reportDeviceId]: false }));
    }
  }

  async function handleSaveAll() {
    for (const r of rows) {
      const val = draft[r.reportDeviceId] ?? cur(r);
      const check = validateDurationDraft(val);
      if (check.valid) {
        if (check.empty) {
          await sectionApi.duration(reportId, r.reportDeviceId, { duration: null, durationSeconds: null });
        } else {
          const hPad = val.h.length === 1 ? '0' + val.h : val.h;
          const mPad = val.m.padStart(2, '0');
          const sPad = val.s.padStart(2, '0');
          const hms = `${hPad}:${mPad}:${sPad}`;
          const secs = parseHMS(val.h, val.m, val.s);
          await sectionApi.duration(reportId, r.reportDeviceId, { duration: hms, durationSeconds: secs });
        }
      }
    }
    onSaved();
  }

  const totalSecs = (() => {
    if (!total) return 0;
    if (HMS_RE.test(total)) {
      const [hh, mm, ss] = total.split(':');
      return parseHMS(hh, mm, ss);
    }
    return Number(total) || 0;
  })();

  // Real-time calculated total duration from all rows including any active drafts
  const liveTotalSecs = useMemo(() => {
    let sum = 0;
    let hasAny = false;
    for (const r of rows) {
      const val = draft[r.reportDeviceId] ?? cur(r);
      if (val.h || val.m || val.s) {
        sum += parseHMS(val.h, val.m, val.s);
        hasAny = true;
      }
    }
    if (!hasAny && totalSecs > 0) return totalSecs;
    return sum;
  }, [rows, draft, totalSecs]);

  const { h: th, m: tm, s: ts } = formatHMS(liveTotalSecs);
  const totalFormattedHMS = `${th}:${tm}:${ts}`;
  const totalHoursInt = Math.floor(liveTotalSecs / 3600);
  const totalMinutesInt = Math.floor((liveTotalSecs % 3600) / 60);
  const totalSecondsInt = liveTotalSecs % 60;
  const totalHumanText = `${totalHoursInt} Jam ${totalMinutesInt} Menit ${totalSecondsInt} Detik`;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">Section 2.2 — Call Duration</h2>
            <p className="text-xs text-slate-500">Durasi panggilan per perangkat.</p>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span className="text-xs font-semibold text-slate-600">Total Waktu:</span>
              <span
                data-testid="call-total"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200 shadow-2xs"
                title={`Total waktu pemakaian: ${totalHumanText}`}
              >
                <Clock className="h-3.5 w-3.5 text-blue-600" />
                <span>{totalFormattedHMS}</span>
                <span className="font-sans font-medium text-[11px] text-blue-600/90 hidden sm:inline">
                  ({totalHumanText})
                </span>
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Cari perangkat..."
                value={filterText}
                onChange={e => setFilterText(e.target.value)}
                className="h-8 pl-8 pr-6 text-xs rounded-md border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500 w-full sm:w-44"
              />
              {filterText && (
                <button
                  type="button"
                  onClick={() => setFilterText("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                >
                  ×
                </button>
              )}
            </div>
            <div className="flex items-center rounded-lg border bg-slate-100 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("spreadsheet")}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-all ${
                  viewMode === "spreadsheet" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Spreadsheet
              </button>
              <button
                type="button"
                onClick={() => setViewMode("card")}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-all ${
                  viewMode === "card" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" />
                Kartu
              </button>
            </div>
            {canEdit && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleSetAllZero}
                className="h-8 text-xs text-slate-700 hover:text-slate-900 bg-white"
                title="Atur semua baris menjadi 00:00:00"
              >
                Set Semua 00:00:00
              </Button>
            )}
            {canEdit && (
              <Button size="sm" disabled={saving} onClick={() => run(handleSaveAll, "Semua durasi panggilan berhasil disimpan!")} className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white">
                <Save className="mr-1.5 h-3.5 w-3.5" />
                Simpan Semua ({rows.length})
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {viewMode === "spreadsheet" ? (
          <div className="space-y-1">
            <div className="flex sm:hidden items-center justify-between px-1 text-[11px] text-slate-400">
              <span>Geser tabel ke samping untuk melihat semua kolom</span>
              <span>&rarr;</span>
            </div>
            <div className="overflow-x-auto max-h-[70vh] sm:max-h-none rounded-lg border border-slate-200 shadow-2xs overscroll-x-contain">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 font-semibold text-slate-700 sticky top-0 z-30 shadow-xs">
                <tr>
                  <th className="px-3 py-2 text-left sticky left-0 bg-slate-50 z-30 max-w-[125px] sm:max-w-none shadow-[2px_0_5px_-1px_rgba(0,0,0,0.06)]">Perangkat</th>
                  <th className="px-2 py-2 text-center w-64">Input Durasi (Jam : Menit : Detik)</th>
                  <th className="px-2 py-2 text-center w-28">Preview (HH:MM:SS)</th>
                  {canEdit && <th className="px-2 py-2 text-center w-16">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={canEdit ? 4 : 3} className="px-3 py-6 text-center text-xs text-slate-500">
                      Tidak ada perangkat yang cocok dengan pencarian "{filterText}".
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r: any, idx: number) => {
                    const val = cur(r);
                    const displayStr = val.h || val.m || val.s ? `${val.h.padStart(2, "0")}:${val.m.padStart(2, "0")}:${val.s.padStart(2, "0")}` : "—";
                    return (
                      <tr key={r.reportDeviceId} className="hover:bg-slate-50/80">
                        <td className="px-3 py-2 sticky left-0 bg-white z-20 border-r border-slate-200 max-w-[125px] sm:max-w-none shadow-[2px_0_5px_-1px_rgba(0,0,0,0.06)]">
                          <div className="font-semibold text-slate-900 truncate" title={r.aliasRaw}>{r.aliasRaw}</div>
                          <div className="font-mono text-[10px] text-slate-400 truncate">{r.subscribeNumber}</div>
                        </td>
                        <td className="px-2 py-1 text-center">
                          <div className="inline-flex items-center gap-1 font-mono">
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={3}
                              placeholder="00"
                              title="Jam (0–999)"
                              disabled={!canEdit}
                              aria-label={`Hours ${r.aliasRaw}`}
                              data-grid-sec="s22"
                              data-row={idx}
                              data-col="h"
                              value={val.h}
                              onChange={e => onChange(r, "h", e.target.value)}
                              onBlur={() => onBlur(r, "h")}
                              onKeyDown={e => handleGridKeyDown(e, idx, "h", filteredRows.length, "s22")}
                              className="w-12 h-9 sm:h-7 text-center border rounded-md px-1 text-xs font-mono font-medium focus:ring-2 focus:ring-sky-500 focus:bg-sky-50/40 transition-colors"
                            />
                            <span className="font-bold text-slate-400">:</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={2}
                              placeholder="00"
                              title="Menit (00–59)"
                              disabled={!canEdit}
                              aria-label={`Minutes ${r.aliasRaw}`}
                              data-grid-sec="s22"
                              data-row={idx}
                              data-col="m"
                              value={val.m}
                              onChange={e => onChange(r, "m", e.target.value)}
                              onBlur={() => onBlur(r, "m")}
                              onKeyDown={e => handleGridKeyDown(e, idx, "m", filteredRows.length, "s22")}
                              className="w-11 h-9 sm:h-7 text-center border rounded-md px-1 text-xs font-mono font-medium focus:ring-2 focus:ring-sky-500 focus:bg-sky-50/40 transition-colors"
                            />
                            <span className="font-bold text-slate-400">:</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={2}
                              placeholder="00"
                              title="Detik (00–59)"
                              disabled={!canEdit}
                              aria-label={`Seconds ${r.aliasRaw}`}
                              data-grid-sec="s22"
                              data-row={idx}
                              data-col="s"
                              value={val.s}
                              onChange={e => onChange(r, "s", e.target.value)}
                              onBlur={() => onBlur(r, "s")}
                              onKeyDown={e => handleGridKeyDown(e, idx, "s", filteredRows.length, "s22")}
                              className="w-11 h-9 sm:h-7 text-center border rounded-md px-1 text-xs font-mono font-medium focus:ring-2 focus:ring-sky-500 focus:bg-sky-50/40 transition-colors"
                            />
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => setZero(r)}
                                title="Set durasi 00:00:00"
                                className="h-9 sm:h-6 px-2 sm:px-1.5 text-xs sm:text-[10px] text-slate-500 hover:text-sky-700 hover:bg-sky-50 border border-slate-300 rounded-md ml-1 font-medium transition-colors"
                              >
                                00:00
                              </button>
                            )}
                          </div>
                          {errors[r.reportDeviceId] && (
                            <div role="alert" className="text-[10px] text-rose-600 mt-0.5">{errors[r.reportDeviceId]}</div>
                          )}
                        </td>
                        <td className="px-2 py-1 text-center font-mono font-medium text-slate-700">
                          {displayStr}
                        </td>
                        {canEdit && (
                          <td className="px-2 py-1 text-center">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={Boolean(savingId[r.reportDeviceId])}
                              onClick={() => handleSaveRow(r)}
                              className="h-8 sm:h-7 px-2.5 sm:px-2 text-xs sm:text-[11px]"
                            >
                              Simpan
                            </Button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot className="bg-slate-50/95 font-semibold text-slate-900 border-t-2 border-slate-300 sticky bottom-0 z-20 shadow-[0_-2px_6px_rgba(0,0,0,0.04)]">
                <tr>
                  <td className="px-3 py-2.5 sticky left-0 bg-slate-50 z-30 border-r border-slate-200 max-w-[125px] sm:max-w-none shadow-[2px_0_5px_-1px_rgba(0,0,0,0.06)]">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 uppercase tracking-wide text-[11px]">Total</span>
                      <span className="text-[10px] font-normal text-slate-500 bg-slate-200/70 px-1.5 py-0.5 rounded-full">
                        {rows.length} perangkat
                      </span>
                    </div>
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white px-3 py-1 rounded-md border border-slate-200 shadow-2xs">
                      <Clock className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                      <span className="font-semibold text-slate-900">{totalHumanText}</span>
                    </span>
                  </td>
                  <td className="px-2 py-2.5 text-center font-mono font-bold text-slate-900">
                    <span className="inline-block px-2.5 py-1 rounded-md bg-blue-100/90 text-blue-900 border border-blue-300 text-xs shadow-2xs">
                      {totalFormattedHMS}
                    </span>
                  </td>
                  {canEdit && (
                    <td className="px-2 py-2.5 text-center text-[10px] text-slate-500 font-normal">
                      <span className="text-emerald-700 font-semibold">Tersimpan</span>
                    </td>
                  )}
                </tr>
              </tfoot>
            </table>
          </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRows.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Tidak ada perangkat yang cocok dengan pencarian "{filterText}".
              </div>
            ) : (
              filteredRows.map((r: any) => (
                <div
                  key={r.reportDeviceId}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 p-4 rounded-xl border border-slate-200/90 bg-white shadow-xs hover:border-slate-300 hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600 border border-sky-100">
                      <Clock className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900 leading-tight">{r.aliasRaw}</div>
                      <div className="font-mono text-xs text-slate-400 mt-0.5">
                        {r.subscribeNumber} {r.radioType ? `• ${r.radioType}` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-start sm:items-end gap-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg p-1 font-mono">
                        <div className="flex flex-col items-center">
                          <span className="text-[9px] uppercase font-bold text-slate-400 mb-0.5">Jam</span>
                          <input
                            aria-label={`Hours ${r.aliasRaw}`}
                            type="text"
                            inputMode="numeric"
                            maxLength={3}
                            placeholder="00"
                            title="Jam (0–999)"
                            className="w-12 h-8 text-center border rounded-md px-1 text-xs font-mono font-bold bg-white text-slate-900 border-slate-300 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all"
                            disabled={!canEdit}
                            value={cur(r).h}
                            onChange={e => onChange(r, "h", e.target.value)}
                            onBlur={() => onBlur(r, "h")}
                          />
                        </div>
                        <span className="font-bold text-slate-300 text-sm mt-3">:</span>
                        <div className="flex flex-col items-center">
                          <span className="text-[9px] uppercase font-bold text-slate-400 mb-0.5">Mnt</span>
                          <input
                            aria-label={`Minutes ${r.aliasRaw}`}
                            type="text"
                            inputMode="numeric"
                            maxLength={2}
                            placeholder="00"
                            title="Menit (00–59)"
                            className="w-11 h-8 text-center border rounded-md px-1 text-xs font-mono font-bold bg-white text-slate-900 border-slate-300 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all"
                            disabled={!canEdit}
                            value={cur(r).m}
                            onChange={e => onChange(r, "m", e.target.value)}
                            onBlur={() => onBlur(r, "m")}
                          />
                        </div>
                        <span className="font-bold text-slate-300 text-sm mt-3">:</span>
                        <div className="flex flex-col items-center">
                          <span className="text-[9px] uppercase font-bold text-slate-400 mb-0.5">Dtk</span>
                          <input
                            aria-label={`Seconds ${r.aliasRaw}`}
                            type="text"
                            inputMode="numeric"
                            maxLength={2}
                            placeholder="00"
                            title="Detik (00–59)"
                            className="w-11 h-8 text-center border rounded-md px-1 text-xs font-mono font-bold bg-white text-slate-900 border-slate-300 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all"
                            disabled={!canEdit}
                            value={cur(r).s}
                            onChange={e => onChange(r, "s", e.target.value)}
                            onBlur={() => onBlur(r, "s")}
                          />
                        </div>
                      </div>

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => setZero(r)}
                          title="Set 00:00:00"
                          className="h-10 px-2.5 text-xs text-slate-600 hover:text-sky-700 hover:bg-sky-50 border border-slate-300 rounded-lg transition-colors font-medium"
                        >
                          00:00
                        </button>
                      )}
                      {canEdit && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={Boolean(savingId[r.reportDeviceId])}
                          onClick={() => handleSaveRow(r)}
                          className="h-10 px-3.5 text-xs font-medium bg-white hover:bg-slate-50 border-slate-300"
                        >
                          Save
                        </Button>
                      )}
                    </div>
                    {errors[r.reportDeviceId] && (
                      <span role="alert" className="text-xs text-rose-600 font-medium">
                        {errors[r.reportDeviceId]}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
            {filteredRows.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-gradient-to-r from-blue-50/80 via-sky-50/60 to-indigo-50/80 border-2 border-blue-200 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-blue-700 uppercase tracking-wider">
                      Total Waktu Pemakaian Seluruh Perangkat
                    </div>
                    <div className="text-base sm:text-lg font-black font-mono text-slate-900 flex flex-wrap items-center gap-2">
                      <span>{totalFormattedHMS}</span>
                      <span className="text-xs font-semibold font-sans px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                        {totalHumanText}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Kalkulasi otomatis dari <strong>{rows.length} perangkat</strong> Radio POC
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
        {msg && <div role="status" className="text-xs text-slate-600 font-medium">{msg}</div>}

        {/* Box Hasil Total Waktu Pemakaian Call Duration */}
        <div className="rounded-xl border border-blue-200/90 bg-gradient-to-br from-blue-50/90 via-sky-50/50 to-white p-4 shadow-xs mt-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-2xs mt-0.5">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                    Hasil Total Waktu Pemakaian (Call Duration)
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                    {rows.length} Perangkat
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-baseline gap-2">
                  <span className="font-mono text-2xl font-black text-slate-900 tracking-tight">
                    {totalFormattedHMS}
                  </span>
                  <span className="text-sm font-semibold text-slate-700 font-sans">
                    ({totalHumanText})
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  <strong>Catatan Laporan Resmi:</strong> "Total waktu pemakaian seluruh perangkat Radio POC dalam satu periode {totalHumanText}"
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4">
          <SectionNoteCard
            reportId={reportId}
            sectionKey="2.2"
            title="Keterangan Tambahan Section 2.2 — Call Duration"
            description="Opsional — default kosong. Keterangan ini mengisi bagian 'Keterangan tambahan, jika ada:' di bawah tabel Call Duration pada laporan resmi Word/PDF."
            initialNote={note}
            canEdit={canEdit}
            onSaved={onSaved}
          />
        </div>
      </CardContent>
    </Card>
  );
}

export function Section23Editor({ reportId, rows, canEdit, onSaved, note }: { reportId: string; rows: any[]; canEdit: boolean; onSaved: () => void; note?: string }) {
  const [viewMode, setViewMode] = useState<"spreadsheet" | "card">("spreadsheet");
  const [filterText, setFilterText] = useState("");
  const [draft, setDraft] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [bulkBattery, setBulkBattery] = useState("100");
  const [bulkBatteryScope, setBulkBatteryScope] = useState<"all" | "range">("all");
  const [batteryRangeFrom, setBatteryRangeFrom] = useState(1);
  const [batteryRangeTo, setBatteryRangeTo] = useState(Math.min(4, rows.length || 1));
  const { saving, msg, run } = useSave();

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("card");
    }
  }, []);

  const filteredRows = useMemo(() => {
    if (!filterText.trim()) return rows;
    const q = filterText.toLowerCase();
    return rows.filter((r: any) =>
      (r.aliasRaw && r.aliasRaw.toLowerCase().includes(q)) ||
      (r.subscribeNumber && String(r.subscribeNumber).toLowerCase().includes(q))
    );
  }, [rows, filterText]);

  const get = (r: any, k: string) => {
    const key = `${r.reportDeviceId}:${k}`;
    if (key in draft) return draft[key];
    return r[k] ?? "";
  };

  const set = (r: any, k: string, v: string) => {
    const newUpdates: Record<string, any> = { [`${r.reportDeviceId}:${k}`]: v };

    // Auto-calculate WiFi comparator live
    if (k === "wifiCurrentRaw" || k === "wifiPrevRaw") {
      const curW = k === "wifiCurrentRaw" ? v : get(r, "wifiCurrentRaw");
      const prevW = k === "wifiPrevRaw" ? v : get(r, "wifiPrevRaw");
      if (curW !== "" && prevW !== "") {
        const c = parseFloat(curW);
        const p = parseFloat(prevW);
        if (!isNaN(c) && !isNaN(p)) {
          newUpdates[`${r.reportDeviceId}:wifiComparisonRaw`] = c > p ? ">" : "<";
        }
      }
    }

    // Auto-calculate GSM comparator live & suggest 80% quota
    if (k === "gsmCurrentRaw" || k === "gsmPrevRaw") {
      const curG = k === "gsmCurrentRaw" ? v : get(r, "gsmCurrentRaw");
      const prevG = k === "gsmPrevRaw" ? v : get(r, "gsmPrevRaw");
      if (curG !== "" && prevG !== "") {
        const c = parseFloat(curG);
        const p = parseFloat(prevG);
        if (!isNaN(c) && !isNaN(p)) {
          newUpdates[`${r.reportDeviceId}:gsmComparisonRaw`] = c > p ? ">" : "<";
        }
      }
      if (!get(r, "gsm80PctRaw") && curG !== "") {
        const c = parseFloat(curG);
        if (!isNaN(c)) {
          newUpdates[`${r.reportDeviceId}:gsm80PctRaw`] = c > 4000 ? ">" : "<";
        }
      }
    }

    setDraft(prev => ({ ...prev, ...newUpdates }));
    const numericKeys = MGMT_NUMERIC.map(([kk]) => kk);
    if (numericKeys.includes(k as any)) {
      const ok = v === "" || NUMERIC_RE_UI.test(v);
      setErrors(prev => ({ ...prev, [`${r.reportDeviceId}:${k}`]: ok ? "" : "Hanya angka" }));
    }
  };

  function applyBulkBaterai() {
    const val = parseInt(bulkBattery, 10);
    if (isNaN(val) || val < 0 || val > 100) {
      toast.error("Nilai baterai harus angka antara 0 dan 100!");
      return;
    }
    let targetRows: any[] = [];
    if (bulkBatteryScope === "all") {
      targetRows = rows;
    } else {
      const from = Math.max(1, Math.min(batteryRangeFrom, rows.length));
      const to = Math.max(from, Math.min(batteryRangeTo, rows.length));
      targetRows = rows.slice(from - 1, to);
    }
    if (targetRows.length === 0) {
      toast.error("Tidak ada baris yang dipilih!");
      return;
    }
    const updates: Record<string, any> = {};
    for (const r of targetRows) {
      updates[`${r.reportDeviceId}:batteryLevelRaw`] = String(val);
    }
    setDraft(prev => ({ ...prev, ...updates }));
    toast.success(`Nilai baterai ${val}% diterapkan ke ${targetRows.length} perangkat!`);
  }

  function autoCalculateComparators() {
    const updates: Record<string, any> = {};
    let count = 0;
    for (const r of rows) {
      const curW = get(r, "wifiCurrentRaw");
      const prevW = get(r, "wifiPrevRaw");
      if (curW !== "" && prevW !== "") {
        const c = parseFloat(curW);
        const p = parseFloat(prevW);
        if (!isNaN(c) && !isNaN(p)) {
          updates[`${r.reportDeviceId}:wifiComparisonRaw`] = c > p ? ">" : "<";
          count++;
        }
      }
      const curG = get(r, "gsmCurrentRaw");
      const prevG = get(r, "gsmPrevRaw");
      if (curG !== "" && prevG !== "") {
        const c = parseFloat(curG);
        const p = parseFloat(prevG);
        if (!isNaN(c) && !isNaN(p)) {
          updates[`${r.reportDeviceId}:gsmComparisonRaw`] = c > p ? ">" : "<";
          count++;
        }
      }
      const cur80 = get(r, "gsm80PctRaw");
      if (!cur80 || cur80 === "") {
        const c = parseFloat(curG);
        updates[`${r.reportDeviceId}:gsm80PctRaw`] = (!isNaN(c) && c > 4000) ? ">" : "<";
        count++;
      }
    }
    setDraft(prev => ({ ...prev, ...updates }));
    toast.success(`Berhasil menghitung otomatis pembanding untuk ${rows.length} perangkat! Klik "Simpan Semua" untuk menyimpan.`);
  }

  const hasAnyErrors = Object.values(errors).some(Boolean);

  async function handleBatchSave() {
    const items = rows.map((r: any) => {
      const dto: Record<string, string | null> = {};
      for (const [k] of MGMT_NUMERIC) dto[k] = get(r, k) === "" ? null : String(get(r, k));
      for (const [k] of MGMT_COMPARATORS) dto[k] = get(r, k) || null;
      dto.gsm80PctRaw = get(r, "gsm80PctRaw") || null;
      return { reportDeviceId: r.reportDeviceId, data: dto };
    });
    await run(() => sectionApi.batchManagement(reportId, items).then(onSaved), "Semua data Section 2.3 berhasil disimpan!");
  }

  async function handlePullPrevious() {
    if (!window.confirm("Tarik data kuota (P-1) dari laporan periode sebelumnya? Nilai WiFi Prev dan GSM Prev akan diisi otomatis.")) {
      return;
    }
    await run(async () => {
      const res = await sectionApi.pullPrevious(reportId);
      if (!res.ok) throw new Error(res.message);
      onSaved();
    }, "Data periode sebelumnya berhasil ditarik!");
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">Section 2.3 — Device Management</h2>
            <p className="text-xs text-slate-500">
              Pengukuran operasional radio POC (Baterai, WiFi, GSM, dan pembanding kuota).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Cari perangkat..."
                value={filterText}
                onChange={e => setFilterText(e.target.value)}
                className="h-8 pl-8 pr-6 text-xs rounded-md border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500 w-full sm:w-44"
              />
              {filterText && (
                <button
                  type="button"
                  onClick={() => setFilterText("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                >
                  ×
                </button>
              )}
            </div>
            <div className="flex items-center rounded-lg border bg-slate-100 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("spreadsheet")}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-all ${
                  viewMode === "spreadsheet" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Spreadsheet
              </button>
              <button
                type="button"
                onClick={() => setViewMode("card")}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-all ${
                  viewMode === "card" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" />
                Kartu
              </button>
            </div>
            {canEdit && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={saving}
                onClick={handlePullPrevious}
                title="Tarik pemakaian kuota bulan lalu (P-1) dan rencana jadwal secara otomatis"
                className="h-8 text-xs text-amber-700 hover:text-amber-800 hover:bg-amber-50 border-amber-300"
              >
                <Sparkles className="mr-1.5 h-3.5 w-3.5 text-amber-500" />
                Tarik Data Bulan Lalu
              </Button>
            )}
            {canEdit && (
              <Button
                size="sm"
                disabled={saving || hasAnyErrors}
                onClick={handleBatchSave}
                className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Save className="mr-1.5 h-3.5 w-3.5" />
                Simpan Semua ({rows.length})
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {canEdit && rows.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/90 p-2.5 text-xs">
            {/* Quick Set Baterai Seragam */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1 font-semibold text-slate-700">
                <BatteryCharging className="h-3.5 w-3.5 text-emerald-600" />
                Set Baterai Seragam:
              </span>
              <select
                aria-label="Pilih cakupan baris baterai"
                value={bulkBatteryScope}
                onChange={e => setBulkBatteryScope(e.target.value as any)}
                className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800"
              >
                <option value="all">Semua Baris (1 – {rows.length})</option>
                <option value="range">Rentang Baris</option>
              </select>
              {bulkBatteryScope === "range" && (
                <div className="flex items-center gap-1 text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-300">
                  <span>Baris</span>
                  <input
                    type="number"
                    min={1}
                    max={rows.length}
                    value={batteryRangeFrom}
                    onChange={e => setBatteryRangeFrom(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-12 rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-center text-xs font-bold text-slate-800"
                  />
                  <span>s.d.</span>
                  <input
                    type="number"
                    min={1}
                    max={rows.length}
                    value={batteryRangeTo}
                    onChange={e => setBatteryRangeTo(Math.max(1, Math.min(rows.length, parseInt(e.target.value) || 1)))}
                    className="w-12 rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-center text-xs font-bold text-slate-800"
                  />
                </div>
              )}
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={bulkBattery}
                  onChange={e => setBulkBattery(e.target.value)}
                  placeholder="100"
                  className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-center text-xs font-bold text-slate-800"
                />
                <span className="font-medium text-slate-500">%</span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={applyBulkBaterai}
                className="h-7 text-xs bg-white hover:bg-slate-100 font-medium text-slate-800 shadow-2xs"
              >
                Terapkan Baterai
              </Button>
            </div>

            {/* Quick Auto-Calculate Comparators */}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={autoCalculateComparators}
                title="Hitung otomatis nilai pembanding (< / >) untuk WiFi & GSM serta status 80% kuota"
                className="h-7 text-xs text-sky-700 hover:text-sky-800 hover:bg-sky-50 border-sky-300 font-medium shadow-2xs"
              >
                <Sparkles className="mr-1 h-3.5 w-3.5 text-sky-500" />
                Hitung Otomatis Pembanding
              </Button>
            </div>
          </div>
        )}
        {viewMode === "spreadsheet" ? (
          <div className="space-y-1">
            <div className="flex sm:hidden items-center justify-between px-1 text-[11px] text-slate-400">
              <span>Geser tabel ke samping untuk melihat semua kolom</span>
              <span>&rarr;</span>
            </div>
            <div className="overflow-x-auto max-h-[70vh] sm:max-h-none rounded-lg border border-slate-200 shadow-2xs overscroll-x-contain">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 font-semibold text-slate-700 sticky top-0 z-30 shadow-xs">
                <tr>
                  <th className="px-3 py-2 text-left sticky left-0 bg-slate-50 z-30 max-w-[125px] sm:max-w-none shadow-[2px_0_5px_-1px_rgba(0,0,0,0.06)]">Perangkat</th>
                  <th className="px-2 py-2 text-center w-24">Baterai (%)</th>
                  <th className="px-2 py-2 text-center w-24">WiFi (MB)</th>
                  <th className="px-2 py-2 text-center w-24">WiFi P-1 (MB)</th>
                  <th className="px-2 py-2 text-center w-16">Comp WiFi</th>
                  <th className="px-2 py-2 text-center w-24">GSM (MB)</th>
                  <th className="px-2 py-2 text-center w-24">GSM P-1 (MB)</th>
                  <th className="px-2 py-2 text-center w-16">Comp GSM</th>
                  <th className="px-2 py-2 text-center w-28">GSM 80% Quota</th>
                  {canEdit && <th className="px-2 py-2 text-center w-16">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={canEdit ? 10 : 9} className="px-3 py-6 text-center text-xs text-slate-500">
                      Tidak ada perangkat yang cocok dengan pencarian "{filterText}".
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r: any, idx: number) => (
                    <tr key={r.reportDeviceId} className="hover:bg-slate-50/80">
                      <td className="px-3 py-1.5 sticky left-0 bg-white z-20 border-r border-slate-200 max-w-[125px] sm:max-w-none shadow-[2px_0_5px_-1px_rgba(0,0,0,0.06)]">
                        <div className="font-semibold text-slate-900 truncate" title={r.aliasRaw}>{r.aliasRaw}</div>
                        <div className="font-mono text-[10px] text-slate-400 truncate">{r.subscribeNumber}</div>
                      </td>
                      <td className="px-1.5 py-1">
                        <input
                          aria-label={`Battery Level (%) ${r.aliasRaw}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={100}
                          disabled={!canEdit}
                          data-grid-sec="s23"
                          data-row={idx}
                          data-col="batteryLevelRaw"
                          value={get(r, "batteryLevelRaw")}
                          onChange={e => set(r, "batteryLevelRaw", e.target.value)}
                          onKeyDown={e => handleGridKeyDown(e, idx, "batteryLevelRaw", filteredRows.length, "s23")}
                          className="w-full text-center border rounded-md px-1.5 py-1 h-9 sm:h-7 text-xs focus:ring-2 focus:ring-sky-500 focus:bg-sky-50/40 transition-colors"
                          placeholder="0-100"
                        />
                      </td>
                      <td className="px-1.5 py-1">
                        <input
                          aria-label={`WiFi Current ${r.aliasRaw}`}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="any"
                          disabled={!canEdit}
                          data-grid-sec="s23"
                          data-row={idx}
                          data-col="wifiCurrentRaw"
                          value={get(r, "wifiCurrentRaw")}
                          onChange={e => set(r, "wifiCurrentRaw", e.target.value)}
                          onKeyDown={e => handleGridKeyDown(e, idx, "wifiCurrentRaw", filteredRows.length, "s23")}
                          className="w-full text-right border rounded-md px-1.5 py-1 h-9 sm:h-7 text-xs focus:ring-2 focus:ring-sky-500 focus:bg-sky-50/40 transition-colors"
                        />
                      </td>
                      <td className="px-1.5 py-1">
                        <input
                          aria-label={`WiFi Prev ${r.aliasRaw}`}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="any"
                          disabled={!canEdit}
                          data-grid-sec="s23"
                          data-row={idx}
                          data-col="wifiPrevRaw"
                          value={get(r, "wifiPrevRaw")}
                          onChange={e => set(r, "wifiPrevRaw", e.target.value)}
                          onKeyDown={e => handleGridKeyDown(e, idx, "wifiPrevRaw", filteredRows.length, "s23")}
                          className="w-full text-right border rounded-md px-1.5 py-1 h-9 sm:h-7 text-xs focus:ring-2 focus:ring-sky-500 focus:bg-sky-50/40 transition-colors"
                        />
                      </td>
                      <td className="px-1.5 py-1">
                        <select
                          aria-label={`Compiring Usage WiFi ${r.aliasRaw}`}
                          disabled={!canEdit}
                          value={get(r, "wifiComparisonRaw")}
                          onChange={e => set(r, "wifiComparisonRaw", e.target.value)}
                          className="w-full border rounded-md px-1 py-1 h-9 sm:h-7 text-xs font-bold text-center focus:ring-2 focus:ring-sky-500 bg-white"
                        >
                          <option value="">—</option>
                          <option value="<">&lt;</option>
                          <option value=">">&gt;</option>
                        </select>
                      </td>
                      <td className="px-1.5 py-1">
                        <input
                          aria-label={`GSM Current ${r.aliasRaw}`}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="any"
                          disabled={!canEdit}
                          data-grid-sec="s23"
                          data-row={idx}
                          data-col="gsmCurrentRaw"
                          value={get(r, "gsmCurrentRaw")}
                          onChange={e => set(r, "gsmCurrentRaw", e.target.value)}
                          onKeyDown={e => handleGridKeyDown(e, idx, "gsmCurrentRaw", filteredRows.length, "s23")}
                          className="w-full text-right border rounded-md px-1.5 py-1 h-9 sm:h-7 text-xs focus:ring-2 focus:ring-sky-500 focus:bg-sky-50/40 transition-colors"
                        />
                      </td>
                      <td className="px-1.5 py-1">
                        <input
                          aria-label={`GSM Prev ${r.aliasRaw}`}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="any"
                          disabled={!canEdit}
                          data-grid-sec="s23"
                          data-row={idx}
                          data-col="gsmPrevRaw"
                          value={get(r, "gsmPrevRaw")}
                          onChange={e => set(r, "gsmPrevRaw", e.target.value)}
                          onKeyDown={e => handleGridKeyDown(e, idx, "gsmPrevRaw", filteredRows.length, "s23")}
                          className="w-full text-right border rounded-md px-1.5 py-1 h-9 sm:h-7 text-xs focus:ring-2 focus:ring-sky-500 focus:bg-sky-50/40 transition-colors"
                        />
                      </td>
                      <td className="px-1.5 py-1">
                        <select
                          aria-label={`Compiring Usage GSM ${r.aliasRaw}`}
                          disabled={!canEdit}
                          value={get(r, "gsmComparisonRaw")}
                          onChange={e => set(r, "gsmComparisonRaw", e.target.value)}
                          className="w-full border rounded-md px-1 py-1 h-9 sm:h-7 text-xs font-bold text-center focus:ring-2 focus:ring-sky-500 bg-white"
                        >
                          <option value="">—</option>
                          <option value="<">&lt;</option>
                          <option value=">">&gt;</option>
                        </select>
                      </td>
                      <td className="px-1.5 py-1">
                        <select
                          aria-label={`GSM 80% quota ${r.aliasRaw}`}
                          disabled={!canEdit}
                          value={get(r, "gsm80PctRaw")}
                          onChange={e => set(r, "gsm80PctRaw", e.target.value)}
                          className="w-full border rounded-md px-1 py-1 h-9 sm:h-7 text-xs font-medium focus:ring-2 focus:ring-sky-500 bg-white"
                        >
                          {QUOTA_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </td>
                      {canEdit && (
                        <td className="px-1.5 py-1 text-center">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={saving || Boolean(errors[`${r.reportDeviceId}:batteryLevelRaw`])}
                            onClick={() => {
                              const dto: Record<string, string | null> = {};
                              for (const [k] of MGMT_NUMERIC) dto[k] = get(r, k) === "" ? null : String(get(r, k));
                              for (const [k] of MGMT_COMPARATORS) dto[k] = get(r, k) || null;
                              dto.gsm80PctRaw = get(r, "gsm80PctRaw") || null;
                              run(() => sectionApi.management(reportId, r.reportDeviceId, dto).then(onSaved), `Disimpan (${r.aliasRaw})`);
                            }}
                            className="h-8 sm:h-7 px-2.5 sm:px-2 text-xs sm:text-[11px]"
                          >
                            Simpan
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRows.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Tidak ada perangkat yang cocok dengan pencarian "{filterText}".
              </div>
            ) : (
              filteredRows.map((r: any) => (
                <details
                  key={r.reportDeviceId}
                  className="group rounded-xl border border-slate-200/90 bg-white shadow-xs transition-all duration-200 hover:border-slate-300 hover:shadow-sm open:border-emerald-300/80 open:ring-1 open:ring-emerald-100"
                >
                  <summary className="cursor-pointer p-4 text-sm font-semibold text-slate-800 flex items-center justify-between list-none select-none">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100 group-open:bg-emerald-600 group-open:text-white transition-colors">
                        <BatteryCharging className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 group-hover:text-emerald-700 transition-colors leading-tight">
                          {r.aliasRaw}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                          {r.subscribeNumber} {r.radioType ? `• ${r.radioType}` : ""}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {get(r, "batteryLevelRaw") ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <BatteryCharging className="h-3 w-3" />
                          {get(r, "batteryLevelRaw")}%
                        </span>
                      ) : null}
                      <div className="h-7 w-7 rounded-full flex items-center justify-center text-slate-400 group-hover:text-slate-600 group-hover:bg-slate-100 transition-all">
                        <ChevronDown className="h-4 w-4 transition-transform duration-200 group-open:rotate-180" />
                      </div>
                    </div>
                  </summary>
                  <div className="px-4 pb-4 pt-2 border-t border-slate-100/80 space-y-3 bg-slate-50/30 rounded-b-xl">
                    {/* Baterai */}
                    <div className="p-3 rounded-lg bg-emerald-50/40 border border-emerald-100/80">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900 mb-2">
                        <BatteryCharging className="h-3.5 w-3.5 text-emerald-600" />
                        Baterai Radio
                      </div>
                      <label className="block text-xs font-medium text-slate-600">
                        Battery Level (%)
                        <input
                          aria-label={`Battery Level (%) ${r.aliasRaw}`}
                          type="number"
                          min={0}
                          max={100}
                          inputMode="numeric"
                          className="mt-1 w-full sm:w-48 border border-slate-300 rounded-md px-2.5 py-1.5 text-xs font-bold bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 transition-all"
                          disabled={!canEdit}
                          value={get(r, "batteryLevelRaw")}
                          onChange={e => set(r, "batteryLevelRaw", e.target.value)}
                          placeholder="100"
                        />
                        {errors[`${r.reportDeviceId}:batteryLevelRaw`] && (
                          <span role="alert" className="text-xs text-red-600 mt-1 block">{errors[`${r.reportDeviceId}:batteryLevelRaw`]}</span>
                        )}
                      </label>
                    </div>

                    {/* WiFi */}
                    <div className="p-3 rounded-lg bg-sky-50/40 border border-sky-100/80">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-900 mb-2">
                        <Wifi className="h-3.5 w-3.5 text-sky-600" />
                        Pemakaian Data WLAN (WiFi)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <label className="block text-xs font-medium text-slate-600">
                          WiFi Current (MB)
                          <input
                            aria-label={`WiFi Current ${r.aliasRaw}`}
                            type="number"
                            min={0}
                            step="any"
                            inputMode="decimal"
                            className="mt-1 w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-900 focus:ring-2 focus:ring-sky-500 transition-all"
                            disabled={!canEdit}
                            value={get(r, "wifiCurrentRaw")}
                            onChange={e => set(r, "wifiCurrentRaw", e.target.value)}
                          />
                        </label>
                        <label className="block text-xs font-medium text-slate-600">
                          WiFi Prev (MB)
                          <input
                            aria-label={`WiFi Prev ${r.aliasRaw}`}
                            type="number"
                            min={0}
                            step="any"
                            inputMode="decimal"
                            className="mt-1 w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-900 focus:ring-2 focus:ring-sky-500 transition-all"
                            disabled={!canEdit}
                            value={get(r, "wifiPrevRaw")}
                            onChange={e => set(r, "wifiPrevRaw", e.target.value)}
                          />
                        </label>
                        <label className="block text-xs font-medium text-slate-600">
                          Compiring Usage WiFi
                          <select
                            aria-label={`Compiring Usage WiFi ${r.aliasRaw}`}
                            className="mt-1 w-full border border-slate-300 rounded-md px-2 py-1.5 text-xs font-bold text-center bg-white text-slate-900 focus:ring-2 focus:ring-sky-500 transition-all"
                            disabled={!canEdit}
                            value={get(r, "wifiComparisonRaw")}
                            onChange={e => set(r, "wifiComparisonRaw", e.target.value)}
                          >
                            <option value="">—</option>
                            <option value="<">&lt;</option>
                            <option value=">">&gt;</option>
                          </select>
                        </label>
                      </div>
                    </div>

                    {/* GSM */}
                    <div className="p-3 rounded-lg bg-indigo-50/40 border border-indigo-100/80">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-900 mb-2">
                        <Signal className="h-3.5 w-3.5 text-indigo-600" />
                        Pemakaian Data GSM & Kuota
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                        <label className="block text-xs font-medium text-slate-600">
                          GSM Current (MB)
                          <input
                            aria-label={`GSM Current ${r.aliasRaw}`}
                            type="number"
                            min={0}
                            step="any"
                            inputMode="decimal"
                            className="mt-1 w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-900 focus:ring-2 focus:ring-indigo-500 transition-all"
                            disabled={!canEdit}
                            value={get(r, "gsmCurrentRaw")}
                            onChange={e => set(r, "gsmCurrentRaw", e.target.value)}
                          />
                        </label>
                        <label className="block text-xs font-medium text-slate-600">
                          GSM Prev (MB)
                          <input
                            aria-label={`GSM Prev ${r.aliasRaw}`}
                            type="number"
                            min={0}
                            step="any"
                            inputMode="decimal"
                            className="mt-1 w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-900 focus:ring-2 focus:ring-indigo-500 transition-all"
                            disabled={!canEdit}
                            value={get(r, "gsmPrevRaw")}
                            onChange={e => set(r, "gsmPrevRaw", e.target.value)}
                          />
                        </label>
                        <label className="block text-xs font-medium text-slate-600">
                          Compiring Usage GSM
                          <select
                            aria-label={`Compiring Usage GSM ${r.aliasRaw}`}
                            className="mt-1 w-full border border-slate-300 rounded-md px-2 py-1.5 text-xs font-bold text-center bg-white text-slate-900 focus:ring-2 focus:ring-indigo-500 transition-all"
                            disabled={!canEdit}
                            value={get(r, "gsmComparisonRaw")}
                            onChange={e => set(r, "gsmComparisonRaw", e.target.value)}
                          >
                            <option value="">—</option>
                            <option value="<">&lt;</option>
                            <option value=">">&gt;</option>
                          </select>
                        </label>
                        <label className="block text-xs font-medium text-slate-600">
                          GSM 80% Max Quota
                          <select
                            aria-label={`GSM 80% quota ${r.aliasRaw}`}
                            className="mt-1 w-full border border-slate-300 rounded-md px-2 py-1.5 text-xs font-medium bg-white text-slate-900 focus:ring-2 focus:ring-indigo-500 transition-all"
                            disabled={!canEdit}
                            value={get(r, "gsm80PctRaw")}
                            onChange={e => set(r, "gsm80PctRaw", e.target.value)}
                          >
                            {QUOTA_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                        </label>
                      </div>
                    </div>

                    {canEdit && (
                      <div className="pt-2 flex justify-end">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={saving || Boolean(errors[`${r.reportDeviceId}:batteryLevelRaw`])}
                          onClick={() => {
                            const dto: Record<string, string | null> = {};
                            for (const [k] of MGMT_NUMERIC) dto[k] = get(r, k) === "" ? null : String(get(r, k));
                            for (const [k] of MGMT_COMPARATORS) dto[k] = get(r, k) || null;
                            dto.gsm80PctRaw = get(r, "gsm80PctRaw") || null;
                            run(() => sectionApi.management(reportId, r.reportDeviceId, dto).then(onSaved), `Disimpan (${r.aliasRaw})`);
                          }}
                          className="w-full sm:w-auto h-8 text-xs font-medium bg-white hover:bg-slate-50 border-slate-300"
                        >
                          <Save className="mr-1.5 h-3.5 w-3.5 text-slate-600" />
                          Save
                        </Button>
                      </div>
                    )}
                  </div>
                </details>
              ))
            )}
          </div>
        )}
        {msg && <div role="status" className="text-xs text-slate-600 font-medium">{msg}</div>}

        <div className="mt-4">
          <SectionNoteCard
            reportId={reportId}
            sectionKey="2.3"
            title="Catatan Section 2.3 — Device Management"
            description="Opsional — default kosong. Catatan atau penjelasan status baterai dan penggunaan data perangkat."
            initialNote={note}
            canEdit={canEdit}
            onSaved={onSaved}
          />
        </div>
      </CardContent>
    </Card>
  );
}

export function Section24Editor({ reportId, rows, canEdit, onSaved, note }: { reportId: string; rows: any[]; canEdit: boolean; onSaved: () => void; note?: string }) {
  const [viewMode, setViewMode] = useState<"spreadsheet" | "card">("spreadsheet");
  const [filterText, setFilterText] = useState("");
  const { saving, msg, run } = useSave();

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("card");
    }
  }, []);

  const filteredRows = useMemo(() => {
    if (!filterText.trim()) return rows;
    const q = filterText.toLowerCase();
    return rows.filter((r: any) =>
      (r.aliasRaw && r.aliasRaw.toLowerCase().includes(q)) ||
      (r.subscribeNumber && String(r.subscribeNumber).toLowerCase().includes(q))
    );
  }, [rows, filterText]);

  async function setStatus(r: any, code: string, status: string | null) {
    await run(() => sectionApi.inspection(reportId, r.reportDeviceId, { parameterCode: code, status }).then(onSaved), `Saved ${code}=${status ?? "blank"}`);
  }

  async function handleSetAllOk() {
    if (!window.confirm("Apakah Anda yakin ingin menandai SEMUA parameter inspeksi sebagai OK (O)? Anda masih bisa mengubah parameter yang bermasalah menjadi NOK.")) {
      return;
    }
    await run(() => sectionApi.setAllInspectionOk(reportId).then(onSaved), "Semua parameter inspeksi berhasil diatur ke OK (O)!");
  }

  async function handleSetRowOk(reportDeviceId: string, alias: string) {
    const items = PARAMS.map(([code]) => ({
      reportDeviceId,
      parameterCode: code,
      status: "O" as const,
    }));
    await run(() => sectionApi.batchInspection(reportId, items).then(onSaved), `${alias} diatur ke OK`);
  }

  const getParamStatus = (r: any, code: string) => {
    return r[({ OS: "softwareOs", APP: "softwareApp", CAMERA: "hardwareCamera", LCD: "hardwareLcd", NETWORK: "hardwareNetwork", CHARGE: "hardwareCharge", MODULATION: "systemModulation" } as any)[code]];
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">Section 2.4 — Preventive Inspection (O/N)</h2>
            <p className="text-xs text-slate-500">
              Pemeriksaan fisik dan fungsi sistem radio POC (O = Normal / OK, N = Abnormal / NOK).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Cari perangkat..."
                value={filterText}
                onChange={e => setFilterText(e.target.value)}
                className="h-8 pl-8 pr-6 text-xs rounded-md border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500 w-full sm:w-44"
              />
              {filterText && (
                <button
                  type="button"
                  onClick={() => setFilterText("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                >
                  ×
                </button>
              )}
            </div>
            <div className="flex items-center rounded-lg border bg-slate-100 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("spreadsheet")}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-all ${
                  viewMode === "spreadsheet" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Spreadsheet
              </button>
              <button
                type="button"
                onClick={() => setViewMode("card")}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-all ${
                  viewMode === "card" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" />
                Kartu
              </button>
            </div>
            {canEdit && (
              <Button
                size="sm"
                disabled={saving}
                onClick={handleSetAllOk}
                className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                title="Tandai semua parameter untuk semua perangkat menjadi OK (O)"
              >
                <CheckCheck className="mr-1.5 h-4 w-4" />
                Set Semua OK (O)
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {viewMode === "spreadsheet" ? (
          <div className="space-y-1">
            <div className="flex sm:hidden items-center justify-between px-1 text-[11px] text-slate-400">
              <span>Geser tabel ke samping untuk melihat semua kolom</span>
              <span>&rarr;</span>
            </div>
            <div className="overflow-x-auto max-h-[70vh] sm:max-h-none rounded-lg border border-slate-200 shadow-2xs overscroll-x-contain">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 font-semibold text-slate-700 sticky top-0 z-30 shadow-xs">
                <tr>
                  <th className="px-3 py-2 text-left sticky left-0 bg-slate-50 z-30 max-w-[125px] sm:max-w-none shadow-[2px_0_5px_-1px_rgba(0,0,0,0.06)]">Perangkat</th>
                  {PARAMS.map(([code, label]) => (
                    <th key={code} className="px-2 py-2 text-center" title={label}>
                      {code}
                    </th>
                  ))}
                  {canEdit && <th className="px-2 py-2 text-center w-20">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={canEdit ? PARAMS.length + 2 : PARAMS.length + 1} className="px-3 py-6 text-center text-xs text-slate-500">
                      Tidak ada perangkat yang cocok dengan pencarian "{filterText}".
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r: any) => (
                    <tr key={r.reportDeviceId} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2 sticky left-0 bg-white z-20 border-r border-slate-200 max-w-[125px] sm:max-w-none shadow-[2px_0_5px_-1px_rgba(0,0,0,0.06)]">
                        <div className="font-semibold text-slate-900 truncate" title={r.aliasRaw}>{r.aliasRaw}</div>
                        <div className="font-mono text-[10px] text-slate-400 truncate">{r.subscribeNumber}</div>
                      </td>
                      {PARAMS.map(([code, label]) => {
                        const cur = getParamStatus(r, code);
                        return (
                          <td key={code} className="px-1.5 py-1 text-center">
                            {canEdit ? (
                              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 shadow-2xs bg-slate-50 sm:bg-transparent">
                                <button
                                  type="button"
                                  disabled={saving}
                                  aria-label={`${label} O ${r.aliasRaw}`}
                                  onClick={() => setStatus(r, code, cur === "O" ? null : "O")}
                                  className={`h-8 w-8 sm:h-6 sm:w-6 flex items-center justify-center rounded text-xs sm:text-[11px] font-bold transition-all ${
                                    cur === "O"
                                      ? "bg-emerald-600 text-white shadow-sm"
                                      : "text-slate-400 hover:text-emerald-700 hover:bg-emerald-50"
                                  }`}
                                >
                                  O
                                </button>
                                <button
                                  type="button"
                                  disabled={saving}
                                  aria-label={`${label} N ${r.aliasRaw}`}
                                  onClick={() => setStatus(r, code, cur === "N" ? null : "N")}
                                  className={`h-8 w-8 sm:h-6 sm:w-6 flex items-center justify-center rounded text-xs sm:text-[11px] font-bold transition-all ${
                                    cur === "N"
                                      ? "bg-rose-600 text-white shadow-sm"
                                      : "text-slate-400 hover:text-rose-700 hover:bg-rose-50"
                                  }`}
                                >
                                  N
                                </button>
                              </div>
                            ) : (
                              <Badge status={cur ?? "UNSET"} />
                            )}
                          </td>
                        );
                      })}
                      {canEdit && (
                        <td className="px-2 py-1 text-center whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={saving}
                            onClick={() => handleSetRowOk(r.reportDeviceId, r.aliasRaw)}
                            className="h-8 sm:h-7 px-2.5 sm:px-2 text-xs sm:text-[10px]"
                            title="Tandai semua parameter perangkat ini menjadi OK"
                          >
                            Semua OK
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          </div>
        ) : (
          /* Card View (Accordion) */
          <div className="space-y-3">
            {filteredRows.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Tidak ada perangkat yang cocok dengan pencarian "{filterText}".
              </div>
            ) : (
              filteredRows.map((r: any) => {
                const okCount = PARAMS.filter(([code]) => getParamStatus(r, code) === "O").length;
                const nokCount = PARAMS.filter(([code]) => getParamStatus(r, code) === "N").length;
                return (
                  <details
                    key={r.reportDeviceId}
                    className="group rounded-xl border border-slate-200/90 bg-white shadow-xs transition-all duration-200 hover:border-slate-300 hover:shadow-sm open:border-teal-300/80 open:ring-1 open:ring-teal-100"
                  >
                    <summary className="cursor-pointer p-4 text-sm font-semibold text-slate-800 flex items-center justify-between list-none select-none">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-600 border border-teal-100 group-open:bg-teal-600 group-open:text-white transition-colors">
                          <ShieldCheck className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 group-hover:text-teal-700 transition-colors leading-tight">
                            {r.aliasRaw}
                          </div>
                          <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                            {r.subscribeNumber} {r.radioType ? `• ${r.radioType}` : ""}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {nokCount > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            {nokCount} NOK
                          </span>
                        ) : okCount === PARAMS.length ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCheck className="h-3 w-3" />
                            Lengkap OK
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600">
                            {okCount}/{PARAMS.length} OK
                          </span>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSetRowOk(r.reportDeviceId, r.aliasRaw);
                            }}
                            className="text-[11px] text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md px-2.5 py-1 font-medium transition-colors shadow-2xs"
                            title="Tandai semua parameter perangkat ini menjadi OK"
                          >
                            Semua OK
                          </button>
                        )}
                        <div className="h-7 w-7 rounded-full flex items-center justify-center text-slate-400 group-hover:text-slate-600 group-hover:bg-slate-100 transition-all">
                          <ChevronDown className="h-4 w-4 transition-transform duration-200 group-open:rotate-180" />
                        </div>
                      </div>
                    </summary>
                    <div className="px-4 pb-4 pt-2 border-t border-slate-100/80 space-y-2 bg-slate-50/30 rounded-b-xl">
                      {PARAMS.map(([code, label]) => {
                        const cur = getParamStatus(r, code);
                        return (
                          <div
                            key={code}
                            className={`flex items-center justify-between gap-3 p-2.5 rounded-lg border transition-all ${
                              cur === "O"
                                ? "bg-white border-slate-200/90 shadow-2xs"
                                : cur === "N"
                                ? "bg-rose-50/40 border-rose-200 shadow-2xs"
                                : "bg-white border-slate-200/60"
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-bold font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                {code}
                              </span>
                              <span className="text-xs font-medium text-slate-800">{label}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge status={cur ?? "UNSET"} />
                              {canEdit && (
                                <div className="flex items-center gap-1">
                                  <Button
                                    size="sm"
                                    variant={cur === "O" ? "default" : "outline"}
                                    disabled={saving}
                                    aria-label={`${label} O ${r.aliasRaw}`}
                                    onClick={() => setStatus(r, code, cur === "O" ? null : "O")}
                                    className={`h-8 w-9 px-0 font-bold transition-all ${
                                      cur === "O"
                                        ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                                        : "text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 border-slate-300"
                                    }`}
                                  >
                                    O
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant={cur === "N" ? "default" : "outline"}
                                    disabled={saving}
                                    aria-label={`${label} N ${r.aliasRaw}`}
                                    onClick={() => setStatus(r, code, cur === "N" ? null : "N")}
                                    className={`h-8 w-9 px-0 font-bold transition-all ${
                                      cur === "N"
                                        ? "bg-rose-600 hover:bg-rose-700 text-white shadow-sm"
                                        : "text-slate-600 hover:text-rose-700 hover:bg-rose-50 border-slate-300"
                                    }`}
                                  >
                                    N
                                  </Button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </details>
                );
              })
            )}
          </div>
        )}
        {msg && <div role="status" className="text-xs text-slate-600 font-medium">{msg}</div>}

        <div className="mt-4">
          <SectionNoteCard
            reportId={reportId}
            sectionKey="2.4"
            title="Catatan Section 2.4 — Preventive Inspection"
            description="Opsional — default kosong. Catatan umum hasil inspeksi parameter perangkat (O/N)."
            initialNote={note}
            canEdit={canEdit}
            onSaved={onSaved}
          />
        </div>
      </CardContent>
    </Card>
  );
}

export function Section25Editor({ reportId, rows, devices, canEdit, onSaved, note }: { reportId: string; rows?: any[]; devices?: any[]; canEdit: boolean; onSaved: () => void; note?: string }) {
  rows = rows ?? [];
  devices = devices ?? [];
  const [form, setForm] = useState({ reportDeviceId: "", entryDate: "", anomaly: "", solution: "", status: "" });
  const { saving, msg, run } = useSave();
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 border border-rose-100">
            <Wrench className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900 text-sm">Section 2.5 — Corrective Maintenance (optional)</h2>
            <p className="text-xs text-slate-500">Pencatatan perbaikan insidentil / anomali perangkat radio POC.</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
            Belum ada catatan pemeliharaan korektif pada periode ini.
          </div>
        ) : (
          <div className="space-y-2.5">
            {rows.map((r: any) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200/90 bg-white p-4 text-sm flex flex-col sm:flex-row sm:items-start justify-between gap-3 shadow-xs hover:border-slate-300 transition-all"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 border border-rose-100">
                    <Wrench className="h-4 w-4" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{r.alias}</span>
                      <span className="text-xs font-mono text-slate-400">• {r.date ?? "—"}</span>
                      {r.status && <Badge status={r.status} />}
                    </div>
                    {r.anomaly && (
                      <div className="text-xs text-slate-700 bg-amber-50/80 border border-amber-200/60 rounded-md px-3 py-1.5 leading-relaxed">
                        <span className="font-semibold text-amber-900">Anomali:</span> {r.anomaly}
                      </div>
                    )}
                    {r.solution && (
                      <div className="text-xs text-slate-700 bg-emerald-50/80 border border-emerald-200/60 rounded-md px-3 py-1.5 leading-relaxed">
                        <span className="font-semibold text-emerald-900">Solusi:</span> {r.solution}
                      </div>
                    )}
                  </div>
                </div>
                {canEdit && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={saving}
                    aria-label={`Delete corrective ${r.id}`}
                    onClick={() => run(() => sectionApi.correctiveDelete(reportId, r.id).then(onSaved), "Deleted")}
                    className="h-8 px-3 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200 self-end sm:self-start"
                  >
                    Hapus
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}

        {canEdit && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3.5">
            <div className="font-semibold text-xs text-slate-800 flex items-center gap-1.5 border-b border-slate-200/70 pb-2">
              <span className="h-2 w-2 rounded-full bg-rose-500"></span>
              Tambah Catatan Pemeliharaan Korektif
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className={labelCls}>
                <span className="font-medium text-slate-700">Perangkat (Scope Report)</span>
                <select
                  aria-label="Corrective device"
                  className="mt-1 w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white focus:ring-2 focus:ring-sky-500"
                  value={form.reportDeviceId}
                  onChange={e => setForm({ ...form, reportDeviceId: e.target.value })}
                >
                  <option value="">— Pilih Perangkat —</option>
                  {devices.map((d: any) => (
                    <option key={d.reportDeviceId} value={d.reportDeviceId}>{d.aliasRaw}</option>
                  ))}
                </select>
              </label>
              <label className={labelCls}>
                <span className="font-medium text-slate-700">Tanggal Kejadian</span>
                <input
                  aria-label="Corrective date"
                  type="date"
                  className="mt-1 w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white focus:ring-2 focus:ring-sky-500"
                  value={form.entryDate}
                  onChange={e => setForm({ ...form, entryDate: e.target.value })}
                />
              </label>
              <label className={labelCls}>
                <span className="font-medium text-slate-700">Anomali / Kendala</span>
                <textarea
                  aria-label="Corrective anomaly"
                  className="mt-1 w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white focus:ring-2 focus:ring-sky-500 resize-none"
                  rows={2}
                  value={form.anomaly}
                  onChange={e => setForm({ ...form, anomaly: e.target.value })}
                  placeholder="Deskripsi kerusakan atau anomali..."
                />
              </label>
              <label className={labelCls}>
                <span className="font-medium text-slate-700">Solusi / Tindak Lanjut</span>
                <textarea
                  aria-label="Corrective solution"
                  className="mt-1 w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white focus:ring-2 focus:ring-sky-500 resize-none"
                  rows={2}
                  value={form.solution}
                  onChange={e => setForm({ ...form, solution: e.target.value })}
                  placeholder="Tindakan korektif yang dilakukan..."
                />
              </label>
              <label className={labelCls}>
                <span className="font-medium text-slate-700">Status Perbaikan</span>
                <select
                  aria-label="Corrective status"
                  className="mt-1 w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white focus:ring-2 focus:ring-sky-500"
                  value={form.status}
                  onChange={e => setForm({ ...form, status: e.target.value })}
                >
                  <option value="">— Pilih Status —</option>
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end pt-1">
              <Button
                size="sm"
                disabled={saving}
                onClick={() => run(() => sectionApi.correctiveCreate(reportId, {
                  reportDeviceId: form.reportDeviceId || null, entryDate: form.entryDate || null,
                  anomaly: form.anomaly || null, solution: form.solution || null, status: form.status || null,
                }).then(() => { setForm({ reportDeviceId: "", entryDate: "", anomaly: "", solution: "", status: "" }); onSaved(); }), "Added")}
                className="h-8 px-4 text-xs font-medium"
              >
                Tambah Catatan
              </Button>
            </div>
          </div>
        )}
        {msg && <div role="status" className="text-xs text-slate-600 font-medium">{msg}</div>}

        <div className="mt-4">
          <SectionNoteCard
            reportId={reportId}
            sectionKey="2.5"
            title="Keterangan Tambahan Section 2.5 — Corrective Maintenance"
            description="Opsional — default kosong. Keterangan ini mengisi bagian 'Keterangan tambahan, jika ada:' di bawah tabel Corrective Maintenance pada laporan resmi Word/PDF."
            initialNote={note}
            canEdit={canEdit}
            onSaved={onSaved}
          />
        </div>
      </CardContent>
    </Card>
  );
}

export function Section26Editor({ reportId, link, canEdit, onSaved, note }: { reportId: string; link: any; canEdit: boolean; onSaved: () => void; note?: string }) {
  const [url, setUrl] = useState(link?.url ?? "");
  const { saving, msg, run } = useSave();
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600 border border-sky-100">
            <Link2 className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900 text-sm">Section 2.6 — Schedule Link</h2>
            <p className="text-xs text-slate-500">Tautan eksternal jadwal realisasi pemeliharaan di SharePoint (opsional).</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <label className={labelCls}>
          <span className="font-medium text-slate-700">Tautan SharePoint (URL)</span>
          <input
            aria-label="Schedule link URL"
            className="mt-1 w-full border border-slate-300 rounded-md px-3 py-2 text-xs bg-white focus:ring-2 focus:ring-sky-500"
            disabled={!canEdit}
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="https://pgncom.sharepoint.com/..."
          />
        </label>
        {canEdit && (
          <div className="flex justify-end">
            <Button
              size="sm"
              disabled={saving}
              onClick={() => run(() => sectionApi.scheduleLink(reportId, { url: url || null }).then(onSaved), "Saved 2.6")}
              className="h-8 px-4 text-xs font-medium"
            >
              <Save className="mr-1.5 h-3.5 w-3.5" />
              Simpan Tautan
            </Button>
          </div>
        )}
        {msg && <div role="status" className="text-xs text-slate-600 font-medium">{msg}</div>}

        <div className="mt-4">
          <SectionNoteCard
            reportId={reportId}
            sectionKey="2.6"
            title="Catatan Section 2.6 — Schedule Realization"
            description="Opsional — default kosong. Catatan tambahan terkait realisasi jadwal di tautan SharePoint."
            initialNote={note}
            canEdit={canEdit}
            onSaved={onSaved}
          />
        </div>
      </CardContent>
    </Card>
  );
}

function EvidenceSlotRow({ reportId, device, category, slotIndex, current, canEdit, saving, onUpload, onDelete }: {
  reportId: string; device: any; category: { type: string; label: string }; slotIndex: number; current: any;
  canEdit: boolean; saving: boolean; onUpload: (file: File) => void; onDelete: () => void;
}) {
  const directUrl = current?.id ? sectionApi.evidenceFileUrl(reportId, current.id) : null;
  const [imgBlobUrl, setImgBlobUrl] = useState<string | null>(directUrl);

  useEffect(() => {
    let active = true;
    let url: string | null = null;
    if (current?.id) {
      sectionApi.downloadEvidence(reportId, current.id)
        .then((blob) => {
          if (!active) return;
          url = URL.createObjectURL(blob);
          setImgBlobUrl(url);
        })
        .catch(() => {
          // Keep direct URL as fallback
          if (!active) return;
          setImgBlobUrl(sectionApi.evidenceFileUrl(reportId, current.id));
        });
    } else {
      setImgBlobUrl(null);
    }
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [reportId, current?.id]);

  const inputId = `ev-${device.reportDeviceId}-${category.type}-${slotIndex}`;
  const cameraInputId = `cam-${device.reportDeviceId}-${category.type}-${slotIndex}`;
  const label = `${category.label} ${slotIndex + 1}`;
  return (
    <div className="flex items-center gap-2.5 p-2 rounded-lg bg-white border border-slate-200/80 shadow-2xs" aria-label={`${label} evidence ${device.aliasRaw}`}>
      {current ? (
        <img
          src={imgBlobUrl || directUrl || ""}
          alt={`${label} ${device.aliasRaw}`}
          className="h-14 w-14 object-contain border border-slate-200 rounded-lg bg-white shadow-2xs cursor-pointer hover:opacity-90"
          loading="lazy"
          onClick={() => {
            const targetUrl = imgBlobUrl || directUrl;
            if (targetUrl) window.open(targetUrl, "_blank");
          }}
          title="Klik untuk melihat ukuran penuh"
        />
      ) : (
        <div className="h-14 w-14 grid place-items-center border-2 border-dashed border-slate-200 rounded-lg bg-slate-50 text-[10px] font-medium text-slate-400">Slot {slotIndex + 1}</div>
      )}
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="text-[11px] font-medium text-slate-700 truncate">{label}{current ? ` · ${current.fileName}` : " · Belum ada foto"}</div>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-1.5">
            {/* File gallery input */}
            <input
              id={inputId}
              aria-label={`${category.type} slot ${slotIndex + 1} file ${device.aliasRaw}`}
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              onChange={e => {
                const f = e.target.files?.[0];
                if (f) onUpload(f);
                e.target.value = "";
              }}
            />
            {/* Direct Camera capture input for mobile */}
            <input
              id={cameraInputId}
              aria-label={`${category.type} slot ${slotIndex + 1} camera ${device.aliasRaw}`}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={e => {
                const f = e.target.files?.[0];
                if (f) onUpload(f);
                e.target.value = "";
              }}
            />
            <Button
              size="sm"
              variant="outline"
              disabled={saving}
              onClick={() => document.getElementById(inputId)?.click()}
              className="h-8 text-xs px-2.5 bg-white hover:bg-slate-50 border-slate-300 font-medium"
              title="Pilih file foto dari galeri / penyimpanan"
            >
              {current ? "Ganti File" : "Pilih File"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={saving}
              onClick={() => document.getElementById(cameraInputId)?.click()}
              className="h-8 px-2.5 text-xs text-sky-700 hover:text-sky-800 hover:bg-sky-50 border-sky-300 font-medium"
              title="Ambil foto langsung dengan kamera HP"
            >
              <Camera className="h-3.5 w-3.5 mr-1" />
              Kamera
            </Button>
            {current && (
              <Button
                size="sm"
                variant="outline"
                disabled={saving}
                aria-label={`Delete ${category.type} slot ${slotIndex + 1} ${device.aliasRaw}`}
                onClick={onDelete}
                className="h-8 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
              >
                Hapus
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function EvidenceSlot({ reportId, device, category, currents, canEdit, saving, onUpload, onDelete }: {
  reportId: string; device: any; category: { type: string; label: string }; currents: (any | null)[]; canEdit: boolean; saving: boolean;
  onUpload: (file: File, slotIndex: number) => void; onDelete: (slotIndex: number) => void;
}) {
  const count = currents.filter(Boolean).length;
  return (
    <div className="rounded-xl border border-slate-200/90 bg-slate-50/40 p-3 space-y-2.5" aria-label={`${category.label} evidence ${device.aliasRaw}`}>
      <div className="flex items-center justify-between border-b border-slate-200/70 pb-2">
        <span className="text-xs font-semibold text-slate-800">{category.label}</span>
        <Badge status={count > 0 ? category.type : "EMPTY"} />
      </div>
      <div className="space-y-2">
        {[0, 1].map(si => (
          <EvidenceSlotRow key={si} reportId={reportId} device={device} category={category} slotIndex={si} current={currents[si] ?? null}
            canEdit={canEdit} saving={saving} onUpload={(f) => onUpload(f, si)} onDelete={() => onDelete(si)} />
        ))}
      </div>
    </div>
  );
}

export function Section27Editor({ reportId, devices, evidences, canEdit, onSaved, note }: { reportId: string; devices?: any[]; evidences?: any[]; canEdit: boolean; onSaved: () => void; note?: string }) {
  const [filterText, setFilterText] = useState("");
  const normalizedDevices = useMemo(
    () =>
      (devices ?? []).map((d: any) => ({
        ...d,
        reportDeviceId: d.reportDeviceId || d.id || "",
      })),
    [devices],
  );
  const { saving, msg, run } = useSave();

  const filteredDevices = useMemo(() => {
    if (!filterText.trim()) return normalizedDevices;
    const q = filterText.toLowerCase();
    return normalizedDevices.filter((d: any) =>
      (d.aliasRaw && d.aliasRaw.toLowerCase().includes(q)) ||
      (d.alias && d.alias.toLowerCase().includes(q)) ||
      (d.subscribeNumber && String(d.subscribeNumber).toLowerCase().includes(q))
    );
  }, [normalizedDevices, filterText]);

  const evidenceMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const e of evidences ?? []) {
      const key = `${e.reportDeviceId}|${e.evidenceType}|${e.slotIndex ?? 0}`;
      if (!map.has(key)) map.set(key, e);
    }
    return map;
  }, [evidences]);

  const bySlot = (deviceId: string, type: string, slotIndex: number) =>
    evidenceMap.get(`${deviceId}|${type}|${slotIndex}`);
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">Section 2.7 — Evidence Photos</h2>
            <p className="text-xs text-slate-500">Maksimal dua foto per kategori per perangkat (2 slot). Format PNG/JPEG. Foto otomatis dikompresi agar hemat memori penyimpanan.</p>
          </div>
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Cari perangkat..."
              value={filterText}
              onChange={e => setFilterText(e.target.value)}
              className="h-8 pl-8 pr-6 text-xs rounded-md border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500 w-full sm:w-48"
            />
            {filterText && (
              <button
                type="button"
                onClick={() => setFilterText("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
              >
                ×
              </button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {filteredDevices.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Tidak ada perangkat yang cocok dengan pencarian "{filterText}".
          </div>
        ) : (
          <div className="space-y-3">
            {filteredDevices.map((d: any) => {
              const devEvs = (evidences || []).filter((e: any) => e.reportDeviceId === d.reportDeviceId);
              const totalSlots = EVIDENCE_SLOTS.length * 2;
              return (
                <details
                  key={d.reportDeviceId}
                  className="group rounded-xl border border-slate-200/90 bg-white shadow-xs transition-all duration-200 hover:border-slate-300 hover:shadow-sm open:border-amber-300/80 open:ring-1 open:ring-amber-100"
                >
                  <summary className="cursor-pointer p-4 text-sm font-semibold text-slate-800 flex items-center justify-between list-none select-none">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 border border-amber-100 group-open:bg-amber-600 group-open:text-white transition-colors">
                        <Camera className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 group-hover:text-amber-700 transition-colors leading-tight">
                          {d.aliasRaw || d.alias || d.reportDeviceId}
                        </div>
                        {d.subscribeNumber && <div className="font-mono text-[11px] text-slate-400 mt-0.5">{d.subscribeNumber}</div>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        devEvs.length >= totalSlots
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : devEvs.length > 0
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}>
                        {devEvs.length}/{totalSlots} Foto
                      </span>
                      <div className="h-7 w-7 rounded-full flex items-center justify-center text-slate-400 group-hover:text-slate-600 group-hover:bg-slate-100 transition-all">
                        <ChevronDown className="h-4 w-4 transition-transform duration-200 group-open:rotate-180" />
                      </div>
                    </div>
                  </summary>
                  <div className="px-4 pb-4 pt-2 border-t border-slate-100/80 grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50/30 rounded-b-xl">
                    {EVIDENCE_SLOTS.map(slot => {
                      const currents = [0, 1].map(si => bySlot(d.reportDeviceId, slot.type, si) ?? null);
                      return (
                        <EvidenceSlot key={slot.type} reportId={reportId} device={d} category={slot} currents={currents} canEdit={canEdit} saving={saving}
                          onUpload={(file, si) => run(() => sectionApi.uploadEvidence(reportId, d.reportDeviceId, slot.type, file, si).then(onSaved), `Foto ${slot.label} (Slot ${si + 1}) berhasil diunggah!`)}
                          onDelete={(si) => { const cur = currents[si]; if (cur) run(() => sectionApi.deleteEvidence(reportId, cur.id).then(onSaved), `Foto ${slot.label} (Slot ${si + 1}) berhasil dihapus!`); }} />
                      );
                    })}
                  </div>
                </details>
              );
            })}
          </div>
        )}
        {msg && <div role="status" className="text-xs text-slate-600 font-medium">{msg}</div>}

        <div className="mt-4">
          <SectionNoteCard
            reportId={reportId}
            sectionKey="2.7"
            title="Rekomendasi & Catatan Section 2.7 / Penutup"
            description="Opsional — default kosong. Catatan ini mengisi bagian 'Rekomendasi' pada bagian Penutup laporan resmi Word/PDF."
            initialNote={note}
            canEdit={canEdit}
            onSaved={onSaved}
          />
        </div>
      </CardContent>
    </Card>
  );
}

"use client";
import { useCallback, useEffect, useState } from "react";
import { Smartphone, Search, Pencil, X, Check, Loader2, History } from "lucide-react";
import { devicesApi } from "@/lib/api/devices";
import { Card, CardContent } from "@/components/ui/Card";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import type { Device, DeviceCondition } from "@/lib/api/types";

const CONDITIONS: { value: DeviceCondition; label: string; color: string }[] = [
  { value: "BELUM_DIPERIKSA", label: "Belum Diperiksa", color: "bg-slate-100 text-slate-600" },
  { value: "BAIK", label: "Baik", color: "bg-emerald-50 text-emerald-700" },
  { value: "KURANG_BAIK", label: "Kurang Baik", color: "bg-amber-50 text-amber-700" },
  { value: "MAINTENANCE", label: "Maintenance", color: "bg-blue-50 text-blue-700" },
  { value: "SEDANG_DIPERBAIKI", label: "Sedang Diperbaiki", color: "bg-red-50 text-red-700" },
];

function conditionBadge(c: DeviceCondition) {
  const cfg = CONDITIONS.find(x => x.value === c) ?? CONDITIONS[0];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg.color}`}>{cfg.label}</span>;
}

export default function DevicesPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Device>>({});
  const [saving, setSaving] = useState(false);
  const [condId, setCondId] = useState<string | null>(null);
  const [condValue, setCondValue] = useState<DeviceCondition>("BELUM_DIPERIKSA");
  const [condNote, setCondNote] = useState("");
  const [condSaving, setCondSaving] = useState(false);

  const load = useCallback(async (q?: string) => {
    try {
      const d = await devicesApi.list(q || undefined);
      setDevices(d);
      setError(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  let searchTimer: ReturnType<typeof setTimeout>;
  function onSearchChange(v: string) {
    setSearch(v);
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { setLoading(true); load(v); }, 300);
  }

  function startEdit(d: Device) {
    setEditId(d.id);
    setEditForm({ aliasRaw: d.aliasRaw, location: d.location, radioType: d.radioType, serialNumber: d.serialNumber, subscribeNumber: d.subscribeNumber, gsmNumber: d.gsmNumber, imei1: d.imei1, imei2: d.imei2, maintenanceNotes: d.maintenanceNotes });
  }

  async function saveEdit() {
    if (!editId) return;
    setSaving(true);
    try {
      await devicesApi.update(editId, editForm);
      setEditId(null);
      await load(search);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  function startCondEdit(d: Device) {
    setCondId(d.id);
    setCondValue(d.condition);
    setCondNote(d.maintenanceNotes ?? "");
  }

  async function saveCond() {
    if (!condId) return;
    setCondSaving(true);
    try {
      await devicesApi.updateCondition(condId, { condition: condValue, note: condNote || null });
      setCondId(null);
      await load(search);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setCondSaving(false);
    }
  }

  if (loading && devices.length === 0) return <div className="space-y-6"><span className="sr-only">Loading devices...</span><PageHeader title="Devices" description="Master radio POC device registry." /><Card><CardContent className="p-4"><SkeletonRows rows={6} /></CardContent></Card></div>;
  if (error && devices.length === 0) return <div className="space-y-6"><PageHeader title="Devices" description="Master radio POC device registry." /><ErrorAlert message={`Failed to load: ${error}`} /></div>;

  return (
    <div className="rp-animate-in space-y-6">
      <PageHeader title="Devices" description="Master radio POC device registry." actions={<span className="text-xs text-slate-500">{devices.length} devices</span>} />

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search alias, SN, subscribe, GSM..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
      </div>

      {error && <ErrorAlert message={error} />}

      {devices.length === 0 ? (
        <Card><CardContent><EmptyState icon={<Smartphone size={22} aria-hidden="true" />} title="No devices found." description={search ? "Try a different search term." : "Import device data to populate the master registry."} /></CardContent></Card>
      ) : (
        <Card><CardContent className="p-0">
          <div className="rp-scroll overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <th className="px-4 py-2">Alias</th>
                <th>Location</th>
                <th>Radio</th>
                <th>Subscribe</th>
                <th>Serial</th>
                <th>GSM</th>
                <th>Condition</th>
                <th className="text-right pr-4">Actions</th>
              </tr></thead>
              <tbody>{devices.map(d => (
                <tr key={d.id} className="border-t border-slate-100 transition-colors hover:bg-slate-50/60">
                  {editId === d.id ? (
                    <>
                      <td className="px-4 py-2"><input className="w-full rounded border border-slate-300 px-2 py-1 text-sm" value={editForm.aliasRaw ?? ""} onChange={e => setEditForm({ ...editForm, aliasRaw: e.target.value })} /></td>
                      <td className="px-2 py-2"><input className="w-full rounded border border-slate-300 px-2 py-1 text-sm" value={editForm.location ?? ""} onChange={e => setEditForm({ ...editForm, location: e.target.value })} /></td>
                      <td className="px-2 py-2"><input className="w-full rounded border border-slate-300 px-2 py-1 text-sm" value={editForm.radioType ?? ""} onChange={e => setEditForm({ ...editForm, radioType: e.target.value })} /></td>
                      <td className="px-2 py-2"><input className="w-24 rounded border border-slate-300 px-2 py-1 font-mono text-sm" value={editForm.subscribeNumber ?? ""} onChange={e => setEditForm({ ...editForm, subscribeNumber: e.target.value })} /></td>
                      <td className="px-2 py-2"><input className="w-28 rounded border border-slate-300 px-2 py-1 font-mono text-sm" value={editForm.serialNumber ?? ""} onChange={e => setEditForm({ ...editForm, serialNumber: e.target.value })} /></td>
                      <td className="px-2 py-2"><input className="w-32 rounded border border-slate-300 px-2 py-1 font-mono text-sm" value={editForm.gsmNumber ?? ""} onChange={e => setEditForm({ ...editForm, gsmNumber: e.target.value })} /></td>
                      <td className="px-2 py-2" colSpan={2}>
                        <div className="flex items-center gap-1">
                          <button onClick={saveEdit} disabled={saving} className="rounded p-1.5 text-emerald-600 hover:bg-emerald-50 disabled:opacity-50">{saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}</button>
                          <button onClick={() => setEditId(null)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><X size={16} /></button>
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-2 font-medium">{d.aliasRaw}</td>
                      <td className="px-2 py-2">{d.location}</td>
                      <td className="px-2 py-2">{d.radioType}</td>
                      <td className="px-2 py-2 font-mono">{d.subscribeNumber}</td>
                      <td className="px-2 py-2 font-mono">{d.serialNumber}</td>
                      <td className="px-2 py-2 font-mono">{d.gsmNumber || "-"}</td>
                      <td className="px-2 py-2">
                        {condId === d.id ? (
                          <div className="flex flex-col gap-1">
                            <select value={condValue} onChange={e => setCondValue(e.target.value as DeviceCondition)} className="rounded border border-slate-300 px-2 py-1 text-xs">
                              {CONDITIONS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                            </select>
                            <input className="rounded border border-slate-300 px-2 py-1 text-xs" placeholder="Note..." value={condNote} onChange={e => setCondNote(e.target.value)} />
                            <div className="flex gap-1">
                              <button onClick={saveCond} disabled={condSaving} className="rounded p-1 text-emerald-600 hover:bg-emerald-50 disabled:opacity-50">{condSaving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}</button>
                              <button onClick={() => setCondId(null)} className="rounded p-1 text-slate-500 hover:bg-slate-100"><X size={14} /></button>
                            </div>
                          </div>
                        ) : (
                          <button onClick={() => startCondEdit(d)} className="cursor-pointer hover:opacity-80">{conditionBadge(d.condition)}</button>
                        )}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <button onClick={() => startEdit(d)} title="Edit device" className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"><Pencil size={15} /></button>
                      </td>
                    </>
                  )}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </CardContent></Card>
      )}
    </div>
  );
}

"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Smartphone,
  Search,
  Pencil,
  Trash2,
  X,
  Check,
  Loader2,
  Plus,
  Activity,
} from "lucide-react";
import { devicesApi } from "@/lib/api/devices";
import { Card, CardContent } from "@/components/ui/Card";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { cn } from "@/lib/utils";
import type { Device, DeviceCondition } from "@/lib/api/types";

/* ── Constants ──────────────────────────────────────────────────────────── */
const CONDITIONS: {
  value: DeviceCondition;
  label: string;
  dot: string;
  pill: string;
  pillActive: string;
}[] = [
  {
    value: "BELUM_DIPERIKSA",
    label: "Belum Diperiksa",
    dot: "bg-slate-400",
    pill: "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50",
    pillActive: "border-slate-400 bg-slate-100 text-slate-800 ring-2 ring-slate-300/60",
  },
  {
    value: "BAIK",
    label: "Baik",
    dot: "bg-emerald-500",
    pill: "border-emerald-200 text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50",
    pillActive: "border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-300/60",
  },
  {
    value: "KURANG_BAIK",
    label: "Kurang Baik",
    dot: "bg-amber-400",
    pill: "border-amber-200 text-amber-700 hover:border-amber-300 hover:bg-amber-50",
    pillActive: "border-amber-400 bg-amber-50 text-amber-800 ring-2 ring-amber-300/60",
  },
  {
    value: "MAINTENANCE",
    label: "Maintenance",
    dot: "bg-blue-500",
    pill: "border-blue-200 text-blue-700 hover:border-blue-300 hover:bg-blue-50",
    pillActive: "border-blue-500 bg-blue-50 text-blue-800 ring-2 ring-blue-300/60",
  },
  {
    value: "SEDANG_DIPERBAIKI",
    label: "Sedang Diperbaiki",
    dot: "bg-red-500",
    pill: "border-red-200 text-red-700 hover:border-red-300 hover:bg-red-50",
    pillActive: "border-red-500 bg-red-50 text-red-800 ring-2 ring-red-300/60",
  },
];

const LOCATIONS = ["Lampung", "Medan", "Batam", "Dumai", "Palembang"];
const RADIO_TYPES = ["PNC460 UL", "VM580D", "PNC360s", "MNC360"];

const INITIAL_DEVICE = {
  aliasRaw: "",
  location: "Lampung",
  radioType: "PNC460 UL",
  serialNumber: "",
  subscribeNumber: "",
  gsmNumber: "",
  imei1: "",
  imei2: "",
};

/* ── Helpers ────────────────────────────────────────────────────────────── */
function ConditionBadge({ value }: { value: DeviceCondition }) {
  const cfg = CONDITIONS.find((x) => x.value === value) ?? CONDITIONS[0];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
        cfg.pill,
      )}
    >
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", cfg.dot)} />
      {cfg.label}
    </span>
  );
}

/* ── Shared modal backdrop ───────────────────────────────────────────────── */
function ModalBackdrop({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>,
    document.body,
  );
}

/* ── Form helpers ───────────────────────────────────────────────────────── */
function FieldInput({
  label, required, optional, mono, placeholder, value, onChange, className,
}: {
  label: string; required?: boolean; optional?: boolean; mono?: boolean;
  placeholder?: string; value: string; onChange: (v: string) => void; className?: string;
}) {
  return (
    <div className={className}>
      <label className="mb-1 block text-xs font-medium text-slate-700">
        {label}{" "}
        {required && <span className="text-red-500">*</span>}
        {optional && <span className="font-normal text-slate-400">(opsional)</span>}
      </label>
      <input
        type="text"
        required={required}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400",
          "focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500",
          mono && "font-mono",
        )}
      />
    </div>
  );
}

function FieldSelect({
  label, required, value, onChange, options, className,
}: {
  label: string; required?: boolean; value: string;
  onChange: (v: string) => void; options: string[]; className?: string;
}) {
  return (
    <div className={className}>
      <label className="mb-1 block text-xs font-medium text-slate-700">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}

/* ── Toast ──────────────────────────────────────────────────────────────── */
type ToastType = "success" | "error";

function Toast({ msg, type, onClose }: { msg: string; type: ToastType; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 4000);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <div
      className={cn(
        "flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm shadow-sm",
        type === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-red-200 bg-red-50 text-red-800",
      )}
    >
      <span>{msg}</span>
      <button
        onClick={onClose}
        className={cn("ml-3 rounded p-0.5 transition-colors", type === "success" ? "hover:bg-emerald-100" : "hover:bg-red-100")}
      >
        <X size={14} />
      </button>
    </div>
  );
}

/* ── Condition Modal (via portal) ───────────────────────────────────────── */
function ConditionModal({
  device,
  saving,
  onSave,
  onCancel,
}: {
  device: Device;
  saving: boolean;
  onSave: (cond: DeviceCondition, note: string) => void;
  onCancel: () => void;
}) {
  const [selected, setSelected] = useState<DeviceCondition>(device.condition);
  const [note, setNote] = useState(device.maintenanceNotes ?? "");

  return (
    <ModalBackdrop onClose={onCancel}>
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100">
              <Activity size={16} className="text-violet-600" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Ubah Kondisi</h3>
              <p className="max-w-[200px] truncate font-mono text-xs text-slate-400">{device.aliasRaw}</p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-5 py-4">
          {/* Pill selector */}
          <div>
            <p className="mb-2 text-xs font-medium text-slate-600">Pilih kondisi perangkat:</p>
            <div className="flex flex-col gap-2">
              {CONDITIONS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setSelected(c.value)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-all duration-150",
                    selected === c.value ? c.pillActive : c.pill,
                  )}
                >
                  <span className={cn("h-2 w-2 shrink-0 rounded-full", c.dot)} />
                  {c.label}
                  {selected === c.value && (
                    <span className="ml-auto">
                      <Check size={14} className="text-current opacity-70" />
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Note */}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Catatan <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <textarea
              rows={2}
              placeholder="Catatan teknis atau tindakan..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-4">
          <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={saving}>
            Batal
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={saving}
            className="min-w-[120px] gap-1.5"
            onClick={() => onSave(selected, note)}
          >
            {saving ? (
              <><Loader2 size={14} className="animate-spin" /> Menyimpan...</>
            ) : (
              <><Check size={14} /> Simpan Kondisi</>
            )}
          </Button>
        </div>
      </div>
    </ModalBackdrop>
  );
}

/* ── Edit Modal (via portal) ────────────────────────────────────────────── */
type EditForm = {
  aliasRaw: string; location: string; radioType: string;
  serialNumber: string; subscribeNumber: string;
  gsmNumber: string; imei1: string; imei2: string; maintenanceNotes: string;
};

function EditModal({
  device, saving, onSave, onCancel,
}: {
  device: Device; saving: boolean;
  onSave: (form: EditForm) => void; onCancel: () => void;
}) {
  const [form, setForm] = useState<EditForm>({
    aliasRaw: device.aliasRaw,
    location: device.location,
    radioType: device.radioType,
    serialNumber: device.serialNumber,
    subscribeNumber: device.subscribeNumber,
    gsmNumber: device.gsmNumber ?? "",
    imei1: device.imei1 ?? "",
    imei2: device.imei2 ?? "",
    maintenanceNotes: device.maintenanceNotes ?? "",
  });

  const f = (key: keyof EditForm) => (v: string) => setForm((p) => ({ ...p, [key]: v }));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave(form);
  }

  return (
    <ModalBackdrop onClose={onCancel}>
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100">
              <Pencil size={16} className="text-blue-600" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Edit Perangkat</h3>
              <p className="max-w-xs truncate font-mono text-xs text-slate-400">{device.aliasRaw}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 px-6 py-5">
            <FieldInput
              label="Alias / Nama Perangkat" required
              placeholder="Contoh: (REG 1) LAMP_SECURITY-3"
              value={form.aliasRaw} onChange={f("aliasRaw")}
            />
            <div className="grid grid-cols-2 gap-3">
              <FieldSelect label="Lokasi / Area" required value={form.location} onChange={f("location")} options={LOCATIONS} />
              <FieldSelect label="Tipe Radio" required value={form.radioType} onChange={f("radioType")} options={RADIO_TYPES} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FieldInput label="Subscribe Number" required mono placeholder="0000176" value={form.subscribeNumber} onChange={f("subscribeNumber")} />
              <FieldInput label="Serial Number" required mono placeholder="23N07A0045" value={form.serialNumber} onChange={f("serialNumber")} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <FieldInput label="Nomor GSM" optional mono placeholder="08118000000" value={form.gsmNumber} onChange={f("gsmNumber")} />
              <FieldInput label="IMEI 1" optional mono placeholder="15 digit" value={form.imei1} onChange={f("imei1")} />
              <FieldInput label="IMEI 2" optional mono placeholder="15 digit" value={form.imei2} onChange={f("imei2")} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Catatan Maintenance <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <textarea
                rows={2}
                placeholder="Catatan teknis, kondisi, atau tindakan..."
                value={form.maintenanceNotes}
                onChange={(e) => setForm((p) => ({ ...p, maintenanceNotes: e.target.value }))}
                className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-6 py-4">
            <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={saving}>
              Batal
            </Button>
            <Button type="submit" size="sm" disabled={saving} className="min-w-[130px] gap-1.5">
              {saving ? (
                <><Loader2 size={14} className="animate-spin" /> Menyimpan...</>
              ) : (
                <><Check size={14} /> Simpan Perubahan</>
              )}
            </Button>
          </div>
        </form>
      </div>
    </ModalBackdrop>
  );
}

/* ── Main Page ──────────────────────────────────────────────────────────── */
export default function DevicesPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // Toast
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  function showToast(msg: string, type: ToastType = "success") { setToast({ msg, type }); }

  // Add Device
  const [showAddForm, setShowAddForm] = useState(false);
  const [newDevice, setNewDevice] = useState(INITIAL_DEVICE);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const aliasInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (showAddForm) aliasInputRef.current?.focus(); }, [showAddForm]);

  // Edit
  const [editDevice, setEditDevice] = useState<Device | null>(null);
  const [saving, setSaving] = useState(false);

  // Delete
  const [deleteTarget, setDeleteTarget] = useState<Device | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Condition modal
  const [condDevice, setCondDevice] = useState<Device | null>(null);
  const [condSaving, setCondSaving] = useState(false);

  /* ── Data fetching ── */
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

  /* ── Condition save ── */
  async function handleSaveCond(cond: DeviceCondition, note: string) {
    if (!condDevice) return;
    setCondSaving(true);
    try {
      await devicesApi.updateCondition(condDevice.id, { condition: cond, note: note || null });
      setCondDevice(null);
      await load(search);
      showToast("Kondisi perangkat berhasil diperbarui.");
    } catch (e: any) {
      showToast(e.message || "Gagal memperbarui kondisi.", "error");
    } finally {
      setCondSaving(false);
    }
  }

  /* ── Add device ── */
  async function handleCreateDevice(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    if (!newDevice.aliasRaw.trim()) { setCreateError("Alias / Nama Perangkat wajib diisi."); return; }
    if (!newDevice.serialNumber.trim()) { setCreateError("Serial Number wajib diisi."); return; }
    if (!newDevice.subscribeNumber.trim()) { setCreateError("Subscribe Number wajib diisi."); return; }
    setCreating(true);
    try {
      await devicesApi.create({
        aliasRaw: newDevice.aliasRaw.trim(),
        location: newDevice.location.trim(),
        radioType: newDevice.radioType.trim(),
        serialNumber: newDevice.serialNumber.trim(),
        subscribeNumber: newDevice.subscribeNumber.trim(),
        gsmNumber: newDevice.gsmNumber.trim() || null,
        imei1: newDevice.imei1.trim() || null,
        imei2: newDevice.imei2.trim() || null,
      });
      setNewDevice(INITIAL_DEVICE);
      setShowAddForm(false);
      showToast(`Perangkat "${newDevice.aliasRaw.trim()}" berhasil ditambahkan!`);
      await load(search);
    } catch (err: any) {
      setCreateError(err.message || "Gagal menambahkan perangkat.");
    } finally {
      setCreating(false);
    }
  }

  /* ── Edit device ── */
  async function handleSaveEdit(form: EditForm) {
    if (!editDevice) return;
    setSaving(true);
    try {
      await devicesApi.update(editDevice.id, {
        aliasRaw: form.aliasRaw.trim(), location: form.location.trim(),
        radioType: form.radioType.trim(), serialNumber: form.serialNumber.trim(),
        subscribeNumber: form.subscribeNumber.trim(),
        gsmNumber: form.gsmNumber.trim() || null, imei1: form.imei1.trim() || null,
        imei2: form.imei2.trim() || null, maintenanceNotes: form.maintenanceNotes.trim() || null,
      });
      setEditDevice(null);
      await load(search);
      showToast("Perangkat berhasil diperbarui.");
    } catch (e: any) {
      showToast(e.message || "Gagal memperbarui perangkat.", "error");
    } finally {
      setSaving(false);
    }
  }

  /* ── Delete device ── */
  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await devicesApi.remove(deleteTarget.id);
      const name = deleteTarget.aliasRaw;
      setDeleteTarget(null);
      await load(search);
      showToast(`Perangkat "${name}" berhasil dihapus.`);
    } catch (e: any) {
      showToast(e.message || "Gagal menghapus perangkat.", "error");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  /* ── Render guards ── */
  if (loading && devices.length === 0)
    return (
      <div className="space-y-6">
        <span className="sr-only">Loading devices... Memuat perangkat...</span>
        <PageHeader title="Data Perangkat Master" description="Daftar master perangkat radio POC seluruh area kerja (Devices)." />
        <Card><CardContent className="p-4"><SkeletonRows rows={6} /></CardContent></Card>
      </div>
    );

  if (error && devices.length === 0)
    return (
      <div className="space-y-6">
        <PageHeader title="Data Perangkat Master" description="Daftar master perangkat radio POC seluruh area kerja (Devices)." />
        <ErrorAlert message={`Gagal memuat: ${error}`} />
      </div>
    );

  return (
    <div className="rp-animate-in space-y-5">
      <PageHeader
        title="Data Perangkat Master"
        description="Daftar master perangkat radio POC seluruh area kerja (Devices)."
        actions={
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 font-medium">{devices.length} perangkat</span>
            <Button
              onClick={() => { setCreateError(null); setShowAddForm((p) => !p); }}
              size="sm"
              variant={showAddForm ? "outline" : "default"}
              className="gap-1.5"
            >
              {showAddForm ? <X size={15} /> : <Plus size={15} />}
              {showAddForm ? "Tutup Form" : "Tambah Device"}
            </Button>
          </div>
        }
      />

      {/* ── Add Device Form ── */}
      {showAddForm && (
        <Card className="border-blue-200 bg-blue-50/20">
          <CardContent className="p-5">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200/60 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-blue-100 p-2 text-blue-700"><Smartphone size={18} /></div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Tambah Device Baru</h3>
                  <p className="text-xs text-slate-500">Form input perangkat radio POC master registry</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowAddForm(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600 transition-colors">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateDevice} className="space-y-4">
              {createError && <ErrorAlert message={createError} />}
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
                <FieldInput label="Alias / Nama Perangkat" required placeholder="Contoh: (REG 1) LAMP_SECURITY-3" value={newDevice.aliasRaw} onChange={(v) => setNewDevice({ ...newDevice, aliasRaw: v })} />
                <FieldSelect label="Lokasi / Area" required value={newDevice.location} onChange={(v) => setNewDevice({ ...newDevice, location: v })} options={LOCATIONS} />
                <FieldSelect label="Tipe Radio" required value={newDevice.radioType} onChange={(v) => setNewDevice({ ...newDevice, radioType: v })} options={RADIO_TYPES} />
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-4">
                <FieldInput label="Subscribe Number" required mono placeholder="Contoh: 0000176" value={newDevice.subscribeNumber} onChange={(v) => setNewDevice({ ...newDevice, subscribeNumber: v })} />
                <FieldInput label="Serial Number" required mono placeholder="Contoh: 23N07A0045" value={newDevice.serialNumber} onChange={(v) => setNewDevice({ ...newDevice, serialNumber: v })} />
                <FieldInput label="Nomor GSM" optional mono placeholder="08118000000" value={newDevice.gsmNumber} onChange={(v) => setNewDevice({ ...newDevice, gsmNumber: v })} />
                <div className="grid grid-cols-2 gap-2">
                  <FieldInput label="IMEI 1" optional mono placeholder="15 digit" value={newDevice.imei1} onChange={(v) => setNewDevice({ ...newDevice, imei1: v })} />
                  <FieldInput label="IMEI 2" optional mono placeholder="15 digit" value={newDevice.imei2} onChange={(v) => setNewDevice({ ...newDevice, imei2: v })} />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowAddForm(false)} disabled={creating}>Batal</Button>
                <Button type="submit" size="sm" disabled={creating} className="gap-1.5">
                  {creating ? <><Loader2 size={14} className="animate-spin" /> Menyimpan...</> : <><Check size={14} /> Simpan Perangkat</>}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* ── Search + toast row ── */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-md flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="text" value={search} onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari alias, SN, subscribe, GSM..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
      </div>

      {/* Toast */}
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      {error && <ErrorAlert message={error} />}

      {/* ── Device Table ── */}
      {devices.length === 0 ? (
        <Card><CardContent>
          <EmptyState
            icon={<Smartphone size={22} aria-hidden="true" />}
            title="Tidak ada perangkat."
            description={search ? "Coba kata kunci lain." : "Import data perangkat untuk mengisi master registry."}
          />
        </CardContent></Card>
      ) : (
        <Card><CardContent className="p-0">
          <div className="rp-scroll overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <th className="px-4 py-3">Alias</th>
                  <th className="px-3 py-3">Lokasi</th>
                  <th className="px-3 py-3">Radio</th>
                  <th className="px-3 py-3">Subscribe</th>
                  <th className="px-3 py-3">Serial</th>
                  <th className="px-3 py-3">GSM</th>
                  <th className="px-3 py-3">Kondisi</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {devices.map((d) => (
                  <tr key={d.id} className="group border-t border-slate-100 transition-colors hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-medium text-slate-800">{d.aliasRaw}</td>
                    <td className="px-3 py-3 text-slate-600">{d.location}</td>
                    <td className="px-3 py-3 text-slate-600">{d.radioType}</td>
                    <td className="px-3 py-3 font-mono text-slate-700">{d.subscribeNumber}</td>
                    <td className="px-3 py-3 font-mono text-slate-700">{d.serialNumber}</td>
                    <td className="px-3 py-3 font-mono text-slate-500">{d.gsmNumber || "—"}</td>

                    {/* Condition badge — click to open modal */}
                    <td className="px-3 py-3">
                      <button
                        onClick={() => setCondDevice(d)}
                        title="Klik untuk ubah kondisi"
                        className="group/cond rounded-lg transition-all hover:ring-2 hover:ring-offset-1 hover:ring-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        <ConditionBadge value={d.condition} />
                      </button>
                    </td>

                    {/* Action buttons */}
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1 opacity-60 transition-opacity group-hover:opacity-100">
                        <button
                          onClick={() => setEditDevice(d)}
                          title="Edit perangkat"
                          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-600"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(d)}
                          title="Hapus perangkat"
                          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent></Card>
      )}

      {/* ── Condition Modal (portal) ── */}
      {condDevice && (
        <ConditionModal
          device={condDevice}
          saving={condSaving}
          onSave={handleSaveCond}
          onCancel={() => setCondDevice(null)}
        />
      )}

      {/* ── Edit Modal (portal) ── */}
      {editDevice && (
        <EditModal
          device={editDevice}
          saving={saving}
          onSave={handleSaveEdit}
          onCancel={() => setEditDevice(null)}
        />
      )}

      {/* ── Delete Confirm (portal) ── */}
      <ConfirmDialog
        open={!!deleteTarget}
        variant="destructive"
        title="Hapus Perangkat?"
        message={
          deleteTarget
            ? `Perangkat "${deleteTarget.aliasRaw}" (SN: ${deleteTarget.serialNumber}) akan dihapus secara permanen dari master registry. Tindakan ini tidak dapat dibatalkan.`
            : ""
        }
        confirmLabel={deleting ? "Menghapus..." : "Ya, Hapus"}
        cancelLabel="Batal"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

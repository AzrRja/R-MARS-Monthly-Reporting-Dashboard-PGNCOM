"use client";
import { useState } from "react";
import { sectionApi, toInputDate } from "@/lib/api/section-data";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

function useSave() {
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function run(fn: () => Promise<unknown>, ok = "Saved") {
    setSaving(true); setMsg(null);
    try { await fn(); setMsg(ok); } catch (e: any) { setMsg(`Failed: ${e.message}`); }
    finally { setSaving(false); }
  }
  return { saving, msg, run };
}

const inputCls = "mt-1 w-full border rounded px-2 py-1 text-sm";
const labelCls = "block text-xs text-slate-600";

export function Section21Editor({ reportId, rows, canEdit, onSaved }: { reportId: string; rows: any[]; canEdit: boolean; onSaved: () => void }) {
  const [draft, setDraft] = useState<Record<string, any>>({});
  const { saving, msg, run } = useSave();
  const get = (r: any, k: string) => draft[`${r.reportDeviceId}:${k}`] ?? toInputDate(r[k]) ?? "";
  const set = (r: any, k: string, v: string) => setDraft({ ...draft, [`${r.reportDeviceId}:${k}`]: v });
  return (
    <Card><CardHeader><h2 className="font-medium">Section 2.1 — Preventive Schedule</h2>
      <p className="text-xs text-slate-500">Manual dates via picker. Alias read-only. Jawal preserved in DOCX.</p></CardHeader>
      <CardContent className="space-y-3">
        {rows.map((r: any) => (
          <details key={r.reportDeviceId} className="border rounded p-3">
            <summary className="cursor-pointer text-sm font-medium">{r.aliasRaw}</summary>
            <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
              <label className={labelCls}>Jadwal Rencana Periode Berjalan
                <input aria-label={`Planned current ${r.aliasRaw}`} type="date" className={inputCls} disabled={!canEdit} value={get(r, "plannedCurrent")} onChange={e => set(r, "plannedCurrent", e.target.value)} /></label>
              <label className={labelCls}>Jadwal Realisasi Periode Berjalan
                <input aria-label={`Realized current ${r.aliasRaw}`} type="date" className={inputCls} disabled={!canEdit} value={get(r, "realizedCurrent")} onChange={e => set(r, "realizedCurrent", e.target.value)} /></label>
              <label className={`${labelCls} md:col-span-2`}>Keterangan
                <textarea aria-label={`Description ${r.aliasRaw}`} className={inputCls} rows={2} disabled={!canEdit} value={draft[`${r.reportDeviceId}:description`] ?? r.description ?? ""} onChange={e => set(r, "description", e.target.value)} /></label>
              <label className={labelCls}>Jawal Rencana Periode Berikutnya
                <input aria-label={`Planned next ${r.aliasRaw}`} type="date" className={inputCls} disabled={!canEdit} value={get(r, "plannedNext")} onChange={e => set(r, "plannedNext", e.target.value)} /></label>
              {canEdit && <div><Button size="sm" disabled={saving} onClick={() => run(() => sectionApi.schedule(reportId, r.reportDeviceId, {
                plannedCurrent: get(r, "plannedCurrent") || null,
                realizedCurrent: get(r, "realizedCurrent") || null,
                description: draft[`${r.reportDeviceId}:description`] ?? r.description ?? null,
                plannedNext: get(r, "plannedNext") || null,
              }).then(onSaved), "Saved 2.1")}>Save</Button></div>}
            </div>
          </details>
        ))}
        {msg && <div role="status" className="text-xs text-slate-600">{msg}</div>}
      </CardContent></Card>
  );
}

const HMS_RE = /^(\d+):([0-5]\d):([0-5]\d)$/;
const SECONDS_RE = /^\d+$/;
export const DURATION_ERROR_MSG = "Enter a valid duration in HH:MM:SS. Hours must be 0 or greater; minutes and seconds must be 00–59.";

export function parseHMS(h: string, m: string, s: string): number {
  const hh = parseInt(h || "0", 10) || 0;
  const mm = parseInt(m || "0", 10) || 0;
  const ss = parseInt(s || "0", 10) || 0;
  return hh * 3600 + mm * 60 + ss;
}

export function formatHMS(total: number): { h: string; m: string; s: string } {
  const hh = Math.floor(total / 3600);
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  return { h: String(hh).padStart(2, '0'), m: String(mm).padStart(2, '0'), s: String(ss).padStart(2, '0') };
}

export function validateDurationDraft(v: { h: string; m: string; s: string }): { valid: boolean; empty: boolean; error?: string } {
  const h = (v.h ?? "").trim();
  const m = (v.m ?? "").trim();
  const s = (v.s ?? "").trim();
  if (h === "" && m === "" && s === "") {
    return { valid: true, empty: true };
  }
  // Incomplete input: any component left blank while another is filled
  if (h === "" || m === "" || s === "") {
    return { valid: false, empty: false, error: DURATION_ERROR_MSG };
  }
  // Hours: non-negative integer >= 0, no arbitrary upper limit (e.g. 100:00:00 is valid)
  if (!/^\d+$/.test(h) || Number(h) < 0) {
    return { valid: false, empty: false, error: DURATION_ERROR_MSG };
  }
  // Minutes: integer 0 through 59
  if (!/^\d{1,2}$/.test(m) || Number(m) < 0 || Number(m) > 59) {
    return { valid: false, empty: false, error: DURATION_ERROR_MSG };
  }
  // Seconds: integer 0 through 59
  if (!/^\d{1,2}$/.test(s) || Number(s) < 0 || Number(s) > 59) {
    return { valid: false, empty: false, error: DURATION_ERROR_MSG };
  }
  return { valid: true, empty: false };
}

export function Section22Editor({ reportId, rows, total, canEdit, onSaved }: { reportId: string; rows: any[]; total: string | null; canEdit: boolean; onSaved: () => void }) {
  const [draft, setDraft] = useState<Record<string, { h: string; m: string; s: string }>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<Record<string, boolean>>({});
  const cur = (r: any) => draft[r.reportDeviceId] ?? (() => {
    if (r.displayValue && HMS_RE.test(r.displayValue)) {
      const [hh, mm, ss] = r.displayValue.split(':');
      return { h: hh, m: mm, s: ss };
    }
    if (r.durationSeconds != null) return formatHMS(r.durationSeconds);
    if (r.durationMinutes != null) return formatHMS(r.durationMinutes * 60);
    return { h: '', m: '', s: '' };
  })();
  function onChange(r: any, field: 'h' | 'm' | 's', v: string) {
    setDraft(prev => {
      const existing = prev[r.reportDeviceId] ?? cur(r);
      return { ...prev, [r.reportDeviceId]: { ...existing, [field]: v } };
    });
    // Do NOT validate on keystroke; clear existing error so user is not interrupted while typing
    if (errors[r.reportDeviceId]) {
      setErrors(prev => ({ ...prev, [r.reportDeviceId]: '' }));
    }
  }
  function onBlurGroup(r: any, e: React.FocusEvent<HTMLDivElement>) {
    if (e.currentTarget.contains(e.relatedTarget as Node)) {
      return; // focus stayed within duration inputs for this device
    }
    const val = draft[r.reportDeviceId] ?? cur(r);
    const check = validateDurationDraft(val);
    if (!check.valid) {
      setErrors(prev => ({ ...prev, [r.reportDeviceId]: check.error! }));
    } else {
      setErrors(prev => ({ ...prev, [r.reportDeviceId]: '' }));
    }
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
      setErrors(prev => ({ ...prev, [r.reportDeviceId]: `Save failed: ${e.message}` }));
    } finally {
      setSavingId(prev => ({ ...prev, [r.reportDeviceId]: false }));
    }
  }
  const totalSecs = (() => {
    if (!total) return 0;
    if (HMS_RE.test(total)) {
      const [hh, mm, ss] = total.split(':');
      return parseHMS(hh, mm, ss);
    }
    return Number(total) || 0;
  })();
  const { h: th, m: tm, s: ts } = formatHMS(totalSecs);
  return (
    <Card><CardHeader><h2 className="font-medium">Section 2.2 — Call Duration</h2>
      <p className="text-xs text-slate-500">HH:MM:SS per device. Blank counts as zero for total but stays blank. One authoritative total.</p></CardHeader>
      <CardContent className="space-y-2">
        <div className="text-sm">Total: <span className="font-mono font-medium" data-testid="call-total">{total != null ? `${th}:${tm}:${ts}` : "—"}</span></div>
        {rows.map((r: any) => (
          <div key={r.reportDeviceId} className="flex items-center gap-2 border rounded p-2">
            <div className="text-sm flex-1"><div className="font-medium">{r.aliasRaw}</div><div className="font-mono text-xs text-slate-500">{r.subscribeNumber}</div></div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1" onBlur={e => onBlurGroup(r, e)}>
                <label className={labelCls}><input aria-label={`Hours ${r.aliasRaw}`} type="text" inputMode="numeric" className="border rounded px-2 py-1 text-sm font-mono w-16" placeholder="HH" disabled={!canEdit} value={cur(r).h} onChange={e => onChange(r, 'h', e.target.value)} /></label>
                <span>:</span>
                <label className={labelCls}><input aria-label={`Minutes ${r.aliasRaw}`} type="text" inputMode="numeric" className="border rounded px-2 py-1 text-sm font-mono w-16" placeholder="MM" disabled={!canEdit} value={cur(r).m} onChange={e => onChange(r, 'm', e.target.value)} /></label>
                <span>:</span>
                <label className={labelCls}><input aria-label={`Seconds ${r.aliasRaw}`} type="text" inputMode="numeric" className="border rounded px-2 py-1 text-sm font-mono w-16" placeholder="SS" disabled={!canEdit} value={cur(r).s} onChange={e => onChange(r, 's', e.target.value)} /></label>
                {canEdit && <Button size="sm" variant="outline" disabled={Boolean(savingId[r.reportDeviceId])} onClick={() => handleSaveRow(r)}>Save</Button>}
              </div>
              {errors[r.reportDeviceId] && <span role="alert" className="text-xs text-red-600 font-medium">{errors[r.reportDeviceId]}</span>}
            </div>
          </div>
        ))}
      </CardContent></Card>
  );
}

const MGMT_NUMERIC = [
  ["batteryLevelRaw", "Battery Level (%)", { min: 0, max: 100 }],
  ["wifiCurrentRaw", "WiFi Usage (MB)", { min: 0 }],
  ["wifiPrevRaw", "WiFi Usage (MB) P-1", { min: 0 }],
  ["gsmCurrentRaw", "GSM Usage (MB)", { min: 0 }],
  ["gsmPrevRaw", "GSM Usage (MB) P-1", { min: 0 }],
] as const;
const MGMT_COMPARATORS = [
  ["wifiComparisonRaw", "Compiring Usage WiFi"],
  ["gsmComparisonRaw", "Compiring Usage GSM"],
] as const;
const NUMERIC_RE_UI = /^(\d+(\.\d+)?|\.\d+)?$/;

const QUOTA_OPTIONS = [
  { value: "", label: "—" },
  { value: "<", label: "< 80%" },
  { value: ">", label: "> 80%" },
  { value: "O", label: "O / OK" },
  { value: "N", label: "N / NOK" },
] as const;

export function Section23Editor({ reportId, rows, canEdit, onSaved }: { reportId: string; rows: any[]; canEdit: boolean; onSaved: () => void }) {
  const [draft, setDraft] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { saving, msg, run } = useSave();
  const get = (r: any, k: string) => {
    const key = `${r.reportDeviceId}:${k}`;
    if (key in draft) return draft[key];
    if (k === "lastCheckedRaw") return toInputDate(r[k]);
    return r[k] ?? "";
  };
  const set = (r: any, k: string, v: string) => {
    setDraft({ ...draft, [`${r.reportDeviceId}:${k}`]: v });
    const numericKeys = MGMT_NUMERIC.map(([kk]) => kk);
    if (numericKeys.includes(k as any)) {
      const ok = v === "" || NUMERIC_RE_UI.test(v);
      setErrors({ ...errors, [`${r.reportDeviceId}:${k}`]: ok ? "" : "Numbers only — no text, units, or comparators." });
    }
  };
  const rowInvalid = (r: any) => MGMT_NUMERIC.some(([k]) => !!errors[`${r.reportDeviceId}:${k}`]);
  return (
    <Card><CardHeader><h2 className="font-medium">Section 2.3 — Device Management</h2>
      <p className="text-xs text-slate-500">Numbers only for measures; comparators and quota are controlled selects.</p></CardHeader>
      <CardContent className="space-y-3">
        {rows.map((r: any) => (
          <details key={r.reportDeviceId} className="border rounded p-3">
            <summary className="cursor-pointer text-sm font-medium">{r.aliasRaw}</summary>
            <div className="mt-2 grid grid-cols-2 md:grid-cols-3 gap-2">
              <label className={labelCls}>Last Checked (date)
                <input aria-label={`Last Checked ${r.aliasRaw}`} type="date" className={inputCls}
                  disabled={!canEdit} value={get(r, "lastCheckedRaw")} onChange={e => set(r, "lastCheckedRaw", e.target.value)} /></label>
              {MGMT_NUMERIC.map(([k, label, range]) => (
                <label key={k} className={labelCls}>{label}
                  <input aria-label={`${label} ${r.aliasRaw}`} type="number" min={(range as any).min} max={(range as any).max} step="any" inputMode="decimal" className={inputCls}
                    disabled={!canEdit} value={get(r, k)} onChange={e => set(r, k, e.target.value)} />
                  {errors[`${r.reportDeviceId}:${k}`] && <span role="alert" className="text-xs text-red-600">{errors[`${r.reportDeviceId}:${k}`]}</span>}</label>
              ))}
              {MGMT_COMPARATORS.map(([k, label]) => (
                <label key={k} className={labelCls}>{label}
                  <select aria-label={`${label} ${r.aliasRaw}`} className={inputCls}
                    disabled={!canEdit} value={get(r, k)} onChange={e => set(r, k, e.target.value)}>
                    <option value="">—</option>
                    <option value="<">&lt;</option>
                    <option value=">">&gt;</option>
                  </select></label>
              ))}
              <label className={labelCls}>GSM 80% dari Maximum Quota GB
                <select aria-label={`GSM 80% quota ${r.aliasRaw}`} className={inputCls}
                  disabled={!canEdit} value={get(r, "gsm80PctRaw")} onChange={e => set(r, "gsm80PctRaw", e.target.value)}>
                  {QUOTA_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select></label>
            </div>
            {canEdit && <div className="mt-2"><Button size="sm" disabled={saving || rowInvalid(r)} onClick={() => {
              const dto: Record<string, string | null> = {};
              dto.lastCheckedRaw = get(r, "lastCheckedRaw") || null;
              for (const [k] of MGMT_NUMERIC) dto[k] = get(r, k) === "" ? null : String(get(r, k));
              for (const [k] of MGMT_COMPARATORS) dto[k] = get(r, k) || null;
              dto.gsm80PctRaw = get(r, "gsm80PctRaw") || null;
              run(() => sectionApi.management(reportId, r.reportDeviceId, dto).then(onSaved), "Saved 2.3");
            }}>Save</Button></div>}
          </details>
        ))}
        {msg && <div role="status" className="text-xs text-slate-600">{msg}</div>}
      </CardContent></Card>
  );
}

const PARAMS = [
  ["OS", "Operating System"], ["APP", "Application"], ["CAMERA", "Camera"], ["LCD", "LCD"],
  ["NETWORK", "Network"], ["CHARGE", "Charge"], ["MODULATION", "Modulation Check"],
] as const;

export function Section24Editor({ reportId, rows, canEdit, onSaved }: { reportId: string; rows: any[]; canEdit: boolean; onSaved: () => void }) {
  const { saving, msg, run } = useSave();
  async function setStatus(r: any, code: string, status: string | null) {
    await run(() => sectionApi.inspection(reportId, r.reportDeviceId, { parameterCode: code, status }).then(onSaved), `Saved ${code}=${status ?? "blank"}`);
  }
  return (
    <Card><CardHeader><h2 className="font-medium">Section 2.4 — Preventive Inspection (O/N)</h2>
      <p className="text-xs text-slate-500">O and N mutually exclusive. Blank = unset, never auto-default.</p></CardHeader>
      <CardContent className="space-y-3">
        {rows.map((r: any) => (
          <details key={r.reportDeviceId} className="border rounded p-3">
            <summary className="cursor-pointer text-sm font-medium">{r.aliasRaw}</summary>
            <div className="mt-2 space-y-1">
              {PARAMS.map(([code, label]) => {
                const cur = r[({ OS: "softwareOs", APP: "softwareApp", CAMERA: "hardwareCamera", LCD: "hardwareLcd", NETWORK: "hardwareNetwork", CHARGE: "hardwareCharge", MODULATION: "systemModulation" } as any)[code]];
                return (
                  <div key={code} className="flex items-center gap-2 text-sm">
                    <span className="w-40">{label}</span>
                    <Badge status={cur ?? "UNSET"} />
                    {canEdit && <>
                      <Button size="sm" variant={cur === "O" ? "default" : "outline"} disabled={saving} aria-label={`${label} O ${r.aliasRaw}`} onClick={() => setStatus(r, code, cur === "O" ? null : "O")}>O</Button>
                      <Button size="sm" variant={cur === "N" ? "default" : "outline"} disabled={saving} aria-label={`${label} N ${r.aliasRaw}`} onClick={() => setStatus(r, code, cur === "N" ? null : "N")}>N</Button>
                    </>}
                  </div>
                );
              })}
            </div>
          </details>
        ))}
        {msg && <div role="status" className="text-xs text-slate-600">{msg}</div>}
      </CardContent></Card>
  );
}

export function Section25Editor({ reportId, rows, devices, canEdit, onSaved }: { reportId: string; rows?: any[]; devices?: any[]; canEdit: boolean; onSaved: () => void }) {
  rows = rows ?? [];
  devices = devices ?? [];
  const [form, setForm] = useState({ reportDeviceId: "", entryDate: "", anomaly: "", solution: "", status: "" });
  const { saving, msg, run } = useSave();
  return (
    <Card><CardHeader><h2 className="font-medium">Section 2.5 — Corrective Maintenance (optional)</h2>
      <p className="text-xs text-slate-500">Empty stays empty. No auto-generation from N.</p></CardHeader>
      <CardContent className="space-y-2">
        {rows.length === 0 && <p className="text-sm text-slate-500">No corrective entries.</p>}
        {rows.map((r: any) => (
          <div key={r.id} className="border rounded p-2 text-sm flex items-center justify-between gap-2">
            <div><span className="font-medium">{r.alias}</span> <span className="text-slate-500">{r.date ?? "—"}</span>
              <div className="text-xs text-slate-600">{r.anomaly ?? ""}{r.solution ? ` → ${r.solution}` : ""} {r.status ? `(${r.status})` : ""}</div></div>
            {canEdit && <Button size="sm" variant="outline" disabled={saving} aria-label={`Delete corrective ${r.id}`} onClick={() => run(() => sectionApi.correctiveDelete(reportId, r.id).then(onSaved), "Deleted")}>Delete</Button>}
          </div>
        ))}
        {canEdit && <div className="border rounded p-3 space-y-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <label className={labelCls}>Device (report scope)
              <select aria-label="Corrective device" className={inputCls} value={form.reportDeviceId} onChange={e => setForm({ ...form, reportDeviceId: e.target.value })}>
                <option value="">—</option>
                {devices.map((d: any) => <option key={d.reportDeviceId} value={d.reportDeviceId}>{d.aliasRaw}</option>)}
              </select></label>
            <label className={labelCls}>Date
              <input aria-label="Corrective date" type="date" className={inputCls} value={form.entryDate} onChange={e => setForm({ ...form, entryDate: e.target.value })} /></label>
            <label className={labelCls}>Anomali
              <textarea aria-label="Corrective anomaly" className={inputCls} rows={2} value={form.anomaly} onChange={e => setForm({ ...form, anomaly: e.target.value })} /></label>
            <label className={labelCls}>Solusi
              <textarea aria-label="Corrective solution" className={inputCls} rows={2} value={form.solution} onChange={e => setForm({ ...form, solution: e.target.value })} /></label>
            <label className={labelCls}>Status (raw)
              <input aria-label="Corrective status" className={inputCls} value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} /></label>
          </div>
          <Button size="sm" disabled={saving} onClick={() => run(() => sectionApi.correctiveCreate(reportId, {
            reportDeviceId: form.reportDeviceId || null, entryDate: form.entryDate || null,
            anomaly: form.anomaly || null, solution: form.solution || null, status: form.status || null,
          }).then(() => { setForm({ reportDeviceId: "", entryDate: "", anomaly: "", solution: "", status: "" }); onSaved(); }), "Added")}>Add entry</Button>
        </div>}
        {msg && <div role="status" className="text-xs text-slate-600">{msg}</div>}
      </CardContent></Card>
  );
}

export function Section26Editor({ reportId, link, canEdit, onSaved }: { reportId: string; link: any; canEdit: boolean; onSaved: () => void }) {
  const [url, setUrl] = useState(link?.url ?? "");
  const { saving, msg, run } = useSave();
  return (
    <Card><CardHeader><h2 className="font-medium">Section 2.6 — Schedule Link</h2></CardHeader>
      <CardContent className="space-y-2">
        <label className={labelCls}>URL (http/https, empty allowed)
          <input aria-label="Schedule link URL" className={inputCls} disabled={!canEdit} value={url} onChange={e => setUrl(e.target.value)} placeholder="https://…" /></label>
        {canEdit && <Button size="sm" disabled={saving} onClick={() => run(() => sectionApi.scheduleLink(reportId, { url: url || null }).then(onSaved), "Saved 2.6")}>Save</Button>}
        {msg && <div role="status" className="text-xs text-slate-600">{msg}</div>}
      </CardContent></Card>
  );
}

const EVIDENCE_SLOTS = [
  { type: "BATTERY", label: "BATTERY" },
  { type: "WLAN", label: "WLAN DATA USAGE" },
  { type: "GSM", label: "GSM DATA USAGE" },
] as const;

function EvidenceSlot({ reportId, device, slot, current, canEdit, saving, onUpload, onDelete }: {
  reportId: string; device: any; slot: { type: string; label: string }; current: any; canEdit: boolean; saving: boolean;
  onUpload: (file: File) => void; onDelete: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const inputId = `ev-${device.reportDeviceId}-${slot.type}`;
  return (
    <div className="border rounded p-2 space-y-2" aria-label={`${slot.label} evidence ${device.aliasRaw}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium">{slot.label}</span>
        <Badge status={current ? current.evidenceType : "EMPTY"} />
      </div>
      {current ? (
        <div className="flex items-center gap-2">
          <img src={sectionApi.evidenceFileUrl(reportId, current.id)} alt={`${slot.label} ${device.aliasRaw}`} className="h-16 w-16 object-contain border rounded bg-white" loading="lazy" />
          <span className="font-mono text-xs truncate max-w-[120px]">{current.fileName}</span>
        </div>
      ) : (
        <div className="text-xs text-slate-500">Empty — cell stays blank in DOCX.</div>
      )}
      {canEdit && (
        <div className="flex items-center gap-2">
          <input id={inputId} aria-label={`${slot.type} file ${device.aliasRaw}`} type="file" accept="image/png,image/jpeg" className="text-xs max-w-[160px]"
            onChange={e => setFile(e.target.files?.[0] ?? null)} />
          <Button size="sm" disabled={saving || !file} onClick={() => { if (file) { onUpload(file); setFile(null); const el = document.getElementById(inputId) as HTMLInputElement | null; if (el) el.value = ""; } }}>
            {current ? "Ganti" : "Upload Foto"}
          </Button>
          {current && <Button size="sm" variant="outline" disabled={saving} aria-label={`Delete ${slot.type} ${device.aliasRaw}`} onClick={onDelete}>Hapus</Button>}
        </div>
      )}
    </div>
  );
}

export function Section27Editor({ reportId, devices, evidences, canEdit, onSaved }: { reportId: string; devices?: any[]; evidences?: any[]; canEdit: boolean; onSaved: () => void }) {
  devices = devices ?? [];
  evidences = evidences ?? [];
  const { saving, msg, run } = useSave();
  const bySlot = (deviceId: string, type: string) => evidences!.find((e: any) => e.reportDeviceId === deviceId && e.evidenceType === type);
  return (
    <Card><CardHeader><h2 className="font-medium">Section 2.7 — Evidence Photos</h2>
      <p className="text-xs text-slate-500">One independent slot per type per device. PNG/JPEG ≤5MB. Missing = empty cell.</p></CardHeader>
      <CardContent className="space-y-3">
        {devices.slice(0, 13).map((d: any) => (
          <details key={d.reportDeviceId} className="border rounded p-3">
            <summary className="cursor-pointer text-sm font-medium">{d.aliasRaw}</summary>
            <div className="mt-2 grid grid-cols-1 md:grid-cols-3 gap-2">
              {EVIDENCE_SLOTS.map(slot => {
                const current = bySlot(d.reportDeviceId, slot.type);
                return (
                  <EvidenceSlot key={slot.type} reportId={reportId} device={d} slot={slot} current={current} canEdit={canEdit} saving={saving}
                    onUpload={(file) => run(() => sectionApi.uploadEvidence(reportId, d.reportDeviceId, slot.type, file).then(onSaved), `${slot.type} saved`)}
                    onDelete={() => current && run(() => sectionApi.deleteEvidence(reportId, current.id).then(onSaved), `${slot.type} deleted`)} />
                );
              })}
            </div>
          </details>
        ))}
        {msg && <div role="status" className="text-xs text-slate-600">{msg}</div>}
      </CardContent></Card>
  );
}

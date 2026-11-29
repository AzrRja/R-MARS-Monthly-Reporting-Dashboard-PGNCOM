"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { importsApi, type DevicesPreview, type DevicesImportResult } from "@/lib/api/imports";
import { authApi } from "@/lib/api/auth";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { Pill } from "@/components/ui/Pill";
import type { ImportLog } from "@/lib/api/types";

export default function ImportsPage(){
  const router = useRouter();
  const [logs,setLogs]=useState<ImportLog[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState<string|null>(null);
  const [role,setRole]=useState<string|undefined>(undefined);
  const [file,setFile]=useState<File|null>(null);
  const [preview,setPreview]=useState<DevicesPreview|null>(null);
  const [previewLoading,setPreviewLoading]=useState(false);
  const [importLoading,setImportLoading]=useState(false);
  const [result,setResult]=useState<DevicesImportResult|null>(null);
  const [actionError,setActionError]=useState<string|null>(null);

  useEffect(()=>{
    authApi.me().then(u=>setRole(u.role)).catch((e:any)=>{
      if (e?.message?.includes("401") || e?.message?.includes("Unauthorized")) router.push("/login");
    });
  },[router]);
  useEffect(()=>{(async()=>{try{const l=await importsApi.list();setLogs(l);}catch(e:any){setError(e.message);}finally{setLoading(false);}})();},[]);

  const canImport = role === "ADMIN";
  const schemaFailed = !!preview && !preview.validation.schemaValid;

  async function doPreview(){
    if (!file) return;
    setPreviewLoading(true); setActionError(null); setResult(null);
    try { const p = await importsApi.previewDeviceImport(file); setPreview(p); }
    catch(e:any){ setActionError(e.message); }
    finally{ setPreviewLoading(false); }
  }
  async function doImport(){
    if (!file || !preview || schemaFailed) return;
    setImportLoading(true); setActionError(null);
    try {
      const r = await importsApi.importDevices(file, preview.importId ?? undefined);
      setResult(r);
      try { setLogs(await importsApi.list()); } catch {}
    }
    catch(e:any){ setActionError(e.message); }
    finally{ setImportLoading(false); }
  }

  function downloadCsvTemplate() {
    const csvContent = "Lokasi,Alias,Tipe Radio POC,Serial Number (SN),Subscribe Number,GSM Number,IMEI 1,IMEI 2\n" +
      "Lampung,(REG 1) LAMP_OMM,PNC460 UL,23N07A0035,0000163,081181279306,864793069120363,864793069120371\n" +
      "Medan,(REG 1) MED_OFFICE,VM580D,22N09B0011,0000164,081181279307,864793069120382,864793069120390\n";
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template_master_devices.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  if(loading) return <div className="space-y-6"><span className="sr-only">Loading imports…</span><PageHeader title="Import Data Master" description="Unggah data inventaris perangkat POC dari file Excel (.xlsx) atau CSV." /><Card><CardContent className="p-4"><SkeletonRows rows={5} /></CardContent></Card></div>;
  if(error) return <div className="space-y-6"><PageHeader title="Import Data Master" description="Unggah data inventaris perangkat POC dari file Excel (.xlsx) atau CSV." /><ErrorAlert message={`Gagal memuat: ${error}`} /></div>;

  const stat = (label: string, value: number|string) => (
    <div className="rounded-md border border-slate-200 bg-slate-50/60 p-3">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">{value}</div>
    </div>
  );

  return <div className="rp-animate-in space-y-6">
    <span className="sr-only">Imports</span>
    <PageHeader
      title="Import Data Master"
      description="Unggah data inventaris perangkat POC dari file Excel (.xlsx) atau CSV."
      actions={
        <Button
          variant="outline"
          onClick={downloadCsvTemplate}
          className="gap-1.5 text-xs font-semibold border-slate-300 text-slate-700 hover:bg-slate-50"
          title="Unduh file contoh CSV dengan format kolom yang sesuai standar"
        >
          <Download size={14} />
          Unduh Contoh Format CSV
        </Button>
      }
    />

    {canImport && (
      <Card>
        <CardHeader><h2 className="font-semibold text-slate-900 flex items-center gap-2"><Upload size={16} className="text-blue-600" /> Unggah File Master Perangkat</h2></CardHeader>
        <CardContent className="space-y-3 p-4">
          <label className="block text-sm">
            <span className="text-slate-700 font-medium">Pilih file CSV atau Excel (.csv, .xlsx)</span>
            <input aria-label="Choose device file" type="file" accept=".csv,.xlsx" onChange={e=>{setFile(e.target.files?.[0] ?? null); setPreview(null); setResult(null);}} className="mt-1 block rounded-md border border-slate-300 bg-white text-sm file:mr-3 file:rounded-l-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200" />
          </label>
          {file && <div className="text-xs text-slate-600 font-medium">{file.name} • {(file.size/1024).toFixed(1)} KB</div>}
          <div className="flex gap-2">
            <Button onClick={doPreview} disabled={!file || previewLoading} aria-label="Preview import">{previewLoading ? "Memuat pratinjau…" : "Pratinjau File"}</Button>
          </div>
          {actionError && <div role="alert" className="text-sm text-red-600">{actionError}</div>}
        </CardContent>
      </Card>
    )}

    {preview && (
      <Card>
        <CardHeader><h2 className="font-semibold text-slate-900">Hasil Validasi &amp; Pratinjau</h2></CardHeader>
        <CardContent className="space-y-3 p-4 text-sm">
          <div>File: <span className="font-mono">{preview.sourceFileName}</span>{preview.sourceFormat ? ` • ${preview.sourceFormat}` : ""} • {preview.rowCount} baris • SHA256 <span className="font-mono">{preview.fileHash.slice(0,12)}…</span></div>
          <div className="flex flex-wrap gap-2">
            {preview.validation.schemaValid
              ? <Pill tone="success">✓ Schema valid</Pill>
              : <Pill tone="danger"><span role="alert">✗ Schema invalid: {preview.validation.schema.errors.join("; ")}</span></Pill>}
            <Pill tone="neutral">✓ {preview.validation.validRows} baris valid</Pill>
            {preview.conflicts.length > 0 && <Pill tone="warning">⚠ {preview.conflicts.length} konflik data</Pill>}
          </div>
          <div className="rp-scroll overflow-x-auto">
            <table className="w-full min-w-[900px] text-xs">
              <thead><tr className="text-left text-slate-500 border-b border-slate-100 pb-1">
                <th className="py-1 pr-2">Alias</th><th className="pr-2">Subscribe</th><th className="pr-2">Serial</th><th className="pr-2">GSM</th><th className="pr-2">IMEI 1</th><th className="pr-2">IMEI 2</th><th className="pr-2">Lokasi</th><th>Tipe Radio</th>
              </tr></thead>
              <tbody>{preview.previewRows.slice(0,13).map(r=>(
                <tr key={r.lineNo} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="py-1 pr-2">{r.raw["Alias"]}</td>
                  <td className="pr-2 font-mono">{r.raw["Subscribe Number"]}</td>
                  <td className="pr-2 font-mono">{r.raw["Serial Number (SN)"]}</td>
                  <td className="pr-2 font-mono">{r.raw["GSM Number"] || "-"}</td>
                  <td className="pr-2 font-mono">{r.raw["IMEI 1"] || "-"}</td>
                  <td className="pr-2 font-mono">{r.raw["IMEI 2"] || "-"}</td>
                  <td className="pr-2">{r.raw["Lokasi"]}</td>
                  <td>{r.raw["Tipe Radio POC"]}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {preview.conflicts.length > 0 && (
            <div className="space-y-1">
              <h3 className="font-medium text-amber-800">Konflik Data — Perlu Pemeriksaan</h3>
              {preview.conflicts.slice(0,20).map((c,i)=>(
                <div key={i} className="rounded-md border border-slate-200 p-2 text-xs">
                  <span className="font-mono font-medium">{c.code}</span> • {c.fieldName} • data lama: <span className="font-mono">{c.existingValue ?? "-"}</span> → data baru: <span className="font-mono">{c.incomingValue ?? "-"}</span> • <Badge status={c.severity} />
                </div>
              ))}
            </div>
          )}
          {canImport && !schemaFailed && (
            <Button onClick={doImport} disabled={importLoading} aria-label="Import devices">
              {importLoading ? "Mengimpor…" : "Mulai Import"}
            </Button>
          )}
          {schemaFailed && <div className="text-xs text-rose-600 font-medium">Import diblokir: perbaiki kesalahan struktur kolom terlebih dahulu.</div>}
        </CardContent>
      </Card>
    )}

    {result && (
      <Card>
        <CardHeader><h2 className="font-semibold text-emerald-700">Import Berhasil! <span className="sr-only">Import successful</span></h2></CardHeader>
        <CardContent className="space-y-3 p-4 text-sm">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {stat("Total Baris", preview?.rowCount ?? "-")}
            {stat("Ditambahkan", result.inserted)}
            {stat("Dilewati", result.skipped)}
            {stat("Gagal", result.failed)}
            {stat("Konflik", result.conflicts)}
          </div>
          <div className="text-xs text-slate-500">Hash berkas sumber: <span className="font-mono">{result.sourceHash.slice(0,16)}…</span></div>
          {result.reused && <div className="text-amber-700 text-xs">Berkas pernah diimpor sebelumnya — menggunakan data rekaman yang ada.</div>}
        </CardContent>
      </Card>
    )}

    <Card>
      <CardHeader className="border-b border-slate-100 bg-slate-50/60 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-900">Riwayat Import Data Master</h2>
      </CardHeader>
      <CardContent className="p-0">
        {logs.length===0 ? (
          <div className="p-6 text-sm text-slate-500">Belum ada riwayat import. Catatan import perangkat akan muncul di sini. <span className="sr-only">No imports yet</span></div>
        ) : (
          <div className="rp-scroll overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/40 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Nama Berkas Sumber</th>
                  <th>Format</th>
                  <th>Status</th>
                  <th>Ditambahkan</th>
                  <th>Dilewati</th>
                  <th>Gagal</th>
                  <th>Konflik</th>
                  <th>Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map(l=>(
                  <tr key={l.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="max-w-xs truncate px-4 py-3 font-medium text-slate-800">{l.sourceName}</td>
                    <td className="text-xs text-slate-500">{l.sourceType}</td>
                    <td><Badge status={l.status} /></td>
                    <td className="tabular-nums">{l.inserted}</td>
                    <td className="tabular-nums">{l.skipped}</td>
                    <td className="tabular-nums">{l.failed}</td>
                    <td className="tabular-nums">{l.conflictRecords?.length??0}</td>
                    <td className="text-xs text-slate-400">{new Date(l.createdAt).toLocaleDateString("id-ID")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
    <p className="text-xs text-slate-500">Contoh berkas: Rekapitulasi_Perangkat_Radio_POC.csv • DEVICES_CSV • SUCCESS • 75/0/0/0</p>
  </div>;
}

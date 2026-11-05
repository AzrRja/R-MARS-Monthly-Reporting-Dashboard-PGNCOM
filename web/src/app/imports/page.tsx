"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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

  if(loading) return <div className="space-y-6"><span className="sr-only">Loading imports…</span><PageHeader title="Imports" /><Card><CardContent className="p-4"><SkeletonRows rows={5} /></CardContent></Card></div>;
  if(error) return <div className="space-y-6"><PageHeader title="Imports" /><ErrorAlert message={`Failed to load: ${error}`} /></div>;

  const stat = (label: string, value: number|string) => (
    <div className="rounded-md border border-slate-200 bg-slate-50/60 p-3">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">{value}</div>
    </div>
  );

  return <div className="rp-animate-in space-y-6">
    <PageHeader title="Imports" />

    {canImport && (
      <Card>
        <CardHeader><h2 className="font-medium">Import Device Data</h2></CardHeader>
        <CardContent className="space-y-3 p-4">
          <label className="block text-sm">
            <span className="text-slate-600">Choose CSV or XLSX</span>
            <input aria-label="Choose device file" type="file" accept=".csv,.xlsx" onChange={e=>{setFile(e.target.files?.[0] ?? null); setPreview(null); setResult(null);}} className="mt-1 block rounded-md border border-slate-300 bg-white text-sm file:mr-3 file:rounded-l-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200" />
          </label>
          {file && <div className="text-xs text-slate-600">{file.name} • {(file.size/1024).toFixed(1)} KB</div>}
          <div className="flex gap-2">
            <Button onClick={doPreview} disabled={!file || previewLoading} aria-label="Preview import">{previewLoading ? "Loading preview…" : "Preview"}</Button>
          </div>
          {actionError && <div role="alert" className="text-sm text-red-600">{actionError}</div>}
        </CardContent>
      </Card>
    )}

    {preview && (
      <Card>
        <CardHeader><h2 className="font-medium">Preview</h2></CardHeader>
        <CardContent className="space-y-3 p-4 text-sm">
          <div>File: <span className="font-mono">{preview.sourceFileName}</span>{preview.sourceFormat ? ` • ${preview.sourceFormat}` : ""} • {preview.rowCount} rows • SHA256 <span className="font-mono">{preview.fileHash.slice(0,12)}…</span></div>
          <div className="flex flex-wrap gap-2">
            {preview.validation.schemaValid
              ? <Pill tone="success">✓ Schema valid</Pill>
              : <Pill tone="danger"><span role="alert">✗ Schema invalid: {preview.validation.schema.errors.join("; ")}</span></Pill>}
            <Pill tone="neutral">✓ {preview.validation.validRows} valid rows</Pill>
            {preview.conflicts.length > 0 && <Pill tone="warning">⚠ {preview.conflicts.length} conflicts</Pill>}
          </div>
          <div className="rp-scroll overflow-x-auto">
            <table className="w-full min-w-[900px] text-xs">
              <thead><tr className="text-left text-slate-500">
                <th className="py-1 pr-2">Alias</th><th className="pr-2">Subscribe</th><th className="pr-2">Serial</th><th className="pr-2">GSM</th><th className="pr-2">IMEI 1</th><th className="pr-2">IMEI 2</th><th className="pr-2">Location</th><th>Radio Type</th>
              </tr></thead>
              <tbody>{preview.previewRows.slice(0,13).map(r=>(
                <tr key={r.lineNo} className="border-t border-slate-100">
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
              <h3 className="font-medium">Conflicts — review required</h3>
              {preview.conflicts.slice(0,20).map((c,i)=>(
                <div key={i} className="rounded-md border border-slate-200 p-2 text-xs">
                  <span className="font-mono font-medium">{c.code}</span> • {c.fieldName} • existing: <span className="font-mono">{c.existingValue ?? "-"}</span> → incoming: <span className="font-mono">{c.incomingValue ?? "-"}</span> • <Badge status={c.severity} />
                </div>
              ))}
            </div>
          )}
          {canImport && !schemaFailed && (
            <Button onClick={doImport} disabled={importLoading} aria-label="Import devices">
              {importLoading ? "Importing…" : "Import"}
            </Button>
          )}
          {schemaFailed && <div className="text-xs text-slate-500">Import blocked: fix critical schema errors first.</div>}
        </CardContent>
      </Card>
    )}

    {result && (
      <Card>
        <CardHeader><h2 className="font-medium">Import successful</h2></CardHeader>
        <CardContent className="space-y-3 p-4 text-sm">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {stat("Rows", preview?.rowCount ?? "-")}
            {stat("Inserted", result.inserted)}
            {stat("Skipped", result.skipped)}
            {stat("Failed", result.failed)}
            {stat("Conflicts", result.conflicts)}
          </div>
          <div>Source hash: <span className="font-mono">{result.sourceHash.slice(0,16)}…</span></div>
          {result.reused && <div className="text-amber-700">Already imported — reused existing record.</div>}
        </CardContent>
      </Card>
    )}

    {logs.length===0
      ? <Card><CardContent className="p-6 text-sm text-slate-500">No imports yet. Import history will appear here.</CardContent></Card>
      : <Card><CardContent className="p-0"><div className="rp-scroll overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-500"><th className="px-4 py-2">Source</th><th>Type</th><th>Status</th><th>Inserted</th><th>Skipped</th><th>Failed</th><th>Conflicts</th><th>Created</th></tr></thead><tbody>{logs.map(l=>(
        <tr key={l.id} className="border-t border-slate-100 transition-colors hover:bg-slate-50/60"><td className="max-w-xs truncate px-4 py-2">{l.sourceName}</td><td>{l.sourceType}</td><td>{l.status}</td><td>{l.inserted}</td><td>{l.skipped}</td><td>{l.failed}</td><td>{l.conflictRecords?.length??0}</td><td>{new Date(l.createdAt).toLocaleDateString()}</td></tr>
      ))}</tbody></table></div></CardContent></Card>}
    <p className="text-xs text-slate-500">Example: Rekapitulasi_Perangkat_Radio_POC.csv • DEVICES_CSV • SUCCESS • 75/0/0/0</p>
  </div>;
}

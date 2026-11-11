"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { reportsApi } from "@/lib/api/reports";
import { authApi, roleCan } from "@/lib/api/auth";
import { sectionApi, type SectionBundle } from "@/lib/api/section-data";
import { Section21Editor, Section22Editor, Section23Editor, Section24Editor, Section25Editor, Section26Editor, Section27Editor } from "@/components/report/SectionEditors";
import { PermitAttachmentPanel } from "@/components/report/PermitAttachment";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { ValidateReportResponse, ReportFile } from "@/lib/api/types";

export default function ReportDetailPage(){
  const params=useParams<{id:string}>();
  const router = useRouter();
  const id=params.id;
  const [role,setRole]=useState<string|undefined>(undefined);
  useEffect(()=>{
    authApi.me()
      .then(u=>setRole(u.role))
      .catch((e:any)=>{
        if (e?.message?.includes("401") || e?.message?.includes("Unauthorized")) router.push("/login");
      });
  },[router]);
  const [report,setReport]=useState<any>(null);
  const [validation,setValidation]=useState<ValidateReportResponse|null>(null);
  const [files,setFiles]=useState<ReportFile[]>([]);
  const [assembly,setAssembly]=useState<any>(null);
  const [sections,setSections]=useState<SectionBundle|null>(null);
  const [loading,setLoading]=useState(true);
  const [validating,setValidating]=useState(false);
  const [generating,setGenerating]=useState(false);
  const [error,setError]=useState<string|null>(null);
  const [genError,setGenError]=useState<string|null>(null);

  async function load(){
    try{ setLoading(true); const r=await reportsApi.get(id); setReport(r);
      try{ const a=await reportsApi.assembly(id); setAssembly(a);}catch{}
      try{ const f=await reportsApi.files(id); setFiles(f);}catch{}
      try{ const s=await sectionApi.all(id); setSections(s);}catch{}
    }catch(e:any){ setError(e.message);}finally{ setLoading(false);}
  }
  async function reloadSections(){
    try{
      const [a,s]=await Promise.all([reportsApi.assembly(id), sectionApi.all(id)]);
      setAssembly(a); setSections(s);
    }catch{}
  }
  useEffect(()=>{ load(); },[id]);

  async function doValidate(){
    setConfirmValidate(false);
    setValidating(true); setGenError(null);
    try{ const v=await reportsApi.validate(id); setValidation(v);}catch(e:any){ setGenError(e.message);}finally{ setValidating(false);}
  }
  async function doGenerate(){
    if(generating) return;
    setConfirmGenerate(false);
    setGenerating(true); setGenError(null);
    try{
      const r=await reportsApi.generate(id);
      await load();
      setValidation(null);
    }catch(e:any){
      const msg=e.message;
      if(msg.includes("409")||msg.includes("GENERATION_IN_PROGRESS")) setGenError("Generation already in progress (409). Please wait 2s and refresh.");
      else setGenError(msg);
    }finally{ setGenerating(false);}
  }
  const [snapshotting,setSnapshotting]=useState(false);
  const [confirmSnapshot,setConfirmSnapshot]=useState(false);
  const [confirmValidate,setConfirmValidate]=useState(false);
  const [confirmGenerate,setConfirmGenerate]=useState(false);
  async function doSnapshot(){
    setConfirmSnapshot(false);
    setSnapshotting(true); setGenError(null);
    try{ await reportsApi.snapshot(id); await load(); }
    catch(e:any){ setGenError(e.message); }
    finally{ setSnapshotting(false); }
  }
  async function downloadBlob(promise: Promise<Blob>, fileName: string){
    try{
      const blob=await promise;
      const url=URL.createObjectURL(blob);
      const a=document.createElement("a"); a.href=url; a.download=fileName; a.click(); URL.revokeObjectURL(url);
    }catch(e:any){ setGenError(e.message); }
  }
  async function download(fileId: string, fileName: string){
    return downloadBlob(reportsApi.download(id, fileId), fileName);
  }
  async function downloadPdf(fileId: string, fileName: string){
    return downloadBlob(reportsApi.downloadPdf(id, fileId), fileName.replace(/\.docx$/i, ".pdf"));
  }

  if(loading) return <div className="space-y-6"><span className="sr-only">Loading report…</span><div className="h-8 w-56 rp-skeleton" /><div className="h-40 w-full rp-skeleton" /></div>;
  if(error) return <div className="space-y-6"><ErrorAlert message={`Failed to load: ${error}`} /></div>;
  if(!report) return <div className="p-6 text-sm text-slate-500">Report not found.</div>;

  const periodLabel=`${report.periodStart.slice(0,10)} s.d. ${report.periodEnd.slice(0,10)}`;
  const canAct = role === undefined || roleCan(role, "generate");
  const canValidateAct = role === undefined || roleCan(role, "validate");
  const canGenerate = report.status!=="ARCHIVED" && canAct;
  const canValidate = canValidateAct;
  const snapshotCount = report.reportDevices?.length ?? assembly?.devicesSnapshot?.length ?? 0;

  return <div className="rp-animate-in space-y-6">
    <PageHeader
      title={report.title ?? "Monthly Report Region 1"}
      description={`Area ${report.area} • ${periodLabel}`}
      breadcrumbs={[{ label: "Reports", href: "/reports" }, { label: report.title ?? "Monthly Report Region 1" }]}
      actions={
        <div className="flex flex-wrap gap-2">
          {canAct && <Button variant="outline" onClick={()=>setConfirmSnapshot(true)} disabled={snapshotting} aria-label="Create snapshot">{snapshotting?"Snapshotting…":"Snapshot"}</Button>}
          {canValidate && <Button variant="outline" onClick={()=>setConfirmValidate(true)} disabled={validating} aria-label="Validate report">{validating?"Validating…":"Validate"}</Button>}
          {canAct && <Button onClick={()=>setConfirmGenerate(true)} disabled={generating||!canGenerate} aria-label="Generate DOCX">{generating?"Generating report…":"Generate"}</Button>}
        </div>
      }
    />
    <div><Badge status={report.status} /></div>
    {genError && <ErrorAlert message={genError} />}

    <Card><CardHeader><h2 className="text-sm font-semibold text-slate-900">Report Information</h2></CardHeader><CardContent className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
      <div><div className="text-xs text-slate-500">Region</div>{report.region}</div>
      <div><div className="text-xs text-slate-500">Area</div>{report.area}</div>
      <div><div className="text-xs text-slate-500">Period</div>{periodLabel}</div>
      <div><div className="text-xs text-slate-500">Contract Number</div>{report.contractNumber||"-"}</div>
      <div><div className="text-xs text-slate-500">Report Version</div>v{report.reportVersion}</div>
      <div><div className="text-xs text-slate-500">Template Version</div><span className="font-mono text-xs break-all">{report.templateVersion.slice(0,12)}…</span></div>
      <div><div className="text-xs text-slate-500">Status</div><Badge status={report.status}/></div>
      <div><div className="text-xs text-slate-500">Created</div>{new Date(report.createdAt).toLocaleDateString()}</div>
      <div><div className="text-xs text-slate-500">Generated</div>{report.generatedAt? new Date(report.generatedAt).toLocaleDateString(): "-"}</div>
    </CardContent></Card>

    <Card><CardHeader className="flex flex-row items-center justify-between"><h2 className="text-sm font-semibold text-slate-900">Validation</h2>{canValidate && <Button size="sm" variant="outline" onClick={()=>setConfirmValidate(true)} disabled={validating}>Validate Report</Button>}</CardHeader>
      <CardContent>
        {!validation? <p className="text-sm text-slate-500">{canValidate ? "Click Validate to check sections 2.1–2.7. 2.3 is BLOCKED_WITH_RAW (expected)." : "Validation requires ADMIN or PIC role."}</p> :
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm">Validation {validation.passed? <span className="text-emerald-600">completed — {validation.checks.filter(c=>c.status==="PASS").length} checks passed</span> : <span className="text-red-600">failed — {validation.overallStatus}</span>} <Badge status={validation.overallStatus} /></div>
          <div className="grid gap-2">
            {validation.sections.map(s=>(
              <details key={s.section} className="rounded-md border border-slate-200 bg-white p-3">
                <summary className="flex items-center justify-between cursor-pointer"><span className="text-sm font-medium">2.{s.section} — {s.section}</span><Badge status={s.status} /></summary>
                <div className="mt-2 text-xs space-y-1">
                  {s.blockers.length>0 && <div><span className="font-medium">Blockers:</span> {s.blockers.join(", ")}</div>}
                  {s.warnings.length>0 && <div><span className="font-medium">Warnings:</span> {s.warnings.join("; ")}</div>}
                  {s.blockers.length===0 && s.warnings.length===0 && <span className="text-slate-500">No warnings</span>}
                </div>
              </details>
            ))}
          </div>
        </div>}
      </CardContent>
    </Card>

    {sections && (sections.schedules || sections.durations) && assembly && (
      <div className="space-y-6">
        <Section21Editor reportId={id} rows={(assembly.sections?.["2.1_preventive_schedules"]?.rows ?? []).map((r: any) => ({ ...r, ...((sections.schedules ?? []).find((s: any) => s.reportDeviceId === r.reportDeviceId) ?? {}) }))} canEdit={!!canAct} onSaved={reloadSections} />
        <Section22Editor reportId={id} rows={(assembly.sections?.["2.2_call_activities"]?.rows ?? []).map((r: any) => ({ ...r, ...((sections.durations ?? []).find((s: any) => s.reportDeviceId === r.reportDeviceId) ?? {}) }))} total={(assembly.sections?.["2.2_call_activities"]?.totals?.totalRaw ?? null)} canEdit={!!canAct} onSaved={reloadSections} />
        <Section23Editor reportId={id} rows={(assembly.sections?.["2.3_device_managements"]?.rows ?? []).map((r: any) => ({ ...r, ...((sections.managements ?? []).find((s: any) => s.reportDeviceId === r.reportDeviceId) ?? {}) }))} canEdit={!!canAct} onSaved={reloadSections} />
        <Section24Editor reportId={id} rows={(assembly.sections?.["2.4_preventive_inspections"]?.rows ?? [])} canEdit={!!canAct} onSaved={reloadSections} />
        <Section25Editor reportId={id} rows={sections.corrective ?? []} devices={assembly.devicesSnapshot ?? []} canEdit={!!canAct} onSaved={reloadSections} />
        <Section26Editor reportId={id} link={sections.scheduleLink} canEdit={!!canAct} onSaved={reloadSections} />
        <Section27Editor reportId={id} devices={assembly.devicesSnapshot ?? []} evidences={sections.evidences ?? []} canEdit={!!canAct} onSaved={reloadSections} />
      </div>
    )}

    <PermitAttachmentPanel reportId={id} canManage={role === undefined || role === "ADMIN"} />

    <Card><CardHeader><h2 className="text-sm font-semibold text-slate-900">Report Snapshot</h2><p className="text-xs text-slate-500">Historical snapshot — not current master devices. {snapshotCount} devices.</p></CardHeader>
      <CardContent>
        {!assembly? <p className="text-sm text-slate-500">Snapshot not loaded.</p> :
        <div className="rp-scroll overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-500"><th className="py-2">Alias</th><th>Subscribe</th><th>Serial</th><th>Radio</th></tr></thead><tbody>{(assembly.devicesSnapshot||[]).slice(0,13).map((d:any)=>(<tr key={d.reportDeviceId} className="border-t"><td className="py-1">{d.aliasRaw}</td><td className="font-mono">{d.subscribeNumber}</td><td className="font-mono">{d.serialNumber}</td><td>{d.radioType}</td></tr>))}</tbody></table></div>}
        <p className="mt-2 text-xs text-slate-500">This is SNAPSHOT DATA — mutations to master devices do not alter this report.</p>
      </CardContent>
    </Card>

    <Card><CardHeader className="flex flex-row items-center justify-between"><h2 className="text-sm font-semibold text-slate-900">Generated File</h2></CardHeader>
      <CardContent>
        {files.length===0? <p className="text-sm text-slate-500">No generated files yet. Click Generate.</p> :
        <div className="space-y-2">{files.map(f=>(
          <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 p-3 text-sm">
            <div className="min-w-0"><div className="font-medium">{f.fileName}</div><div className="text-xs text-slate-500">v{report.reportVersion} • {f.fileSize? `${(f.fileSize/1024).toFixed(0)} KB` : ""} • {new Date(f.createdAt).toLocaleDateString()} • hash {f.templateVersion.slice(0,8)}</div></div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={()=>download(f.id, f.fileName)} aria-label={`Download ${f.fileName}`}>Download Word</Button>
              <Button size="sm" variant="outline" onClick={()=>downloadPdf(f.id, f.fileName)} aria-label={`Download PDF ${f.fileName}`}>Download PDF</Button>
            </div>
          </div>
        ))}</div>}
      </CardContent>
    </Card>

    <ConfirmDialog
      open={confirmSnapshot}
      title="Konfirmasi Snapshot"
      message="Membuat snapshot baru akan menghapus semua data section yang sudah diisi (2.1–2.7). Data master device terkini akan di-snapshot ulang. Lanjutkan?"
      confirmLabel="Ya, buat snapshot"
      variant="destructive"
      onConfirm={doSnapshot}
      onCancel={()=>setConfirmSnapshot(false)}
    />
    <ConfirmDialog
      open={confirmValidate}
      title="Konfirmasi Validasi"
      message="Validasi akan memeriksa kelengkapan semua section (2.1–2.7). Pastikan data sudah terisi dengan benar."
      confirmLabel="Validasi"
      onConfirm={doValidate}
      onCancel={()=>setConfirmValidate(false)}
    />
    <ConfirmDialog
      open={confirmGenerate}
      title="Konfirmasi Generate Report"
      message="Generate akan membuat file DOCX berdasarkan data saat ini. Pastikan semua section sudah lengkap dan validasi sudah dilakukan."
      confirmLabel="Generate"
      onConfirm={doGenerate}
      onCancel={()=>setConfirmGenerate(false)}
    />
  </div>;
}

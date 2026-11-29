"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { reportsApi } from "@/lib/api/reports";
import { authApi, roleCan } from "@/lib/api/auth";
import { sectionApi, type SectionBundle } from "@/lib/api/section-data";
import { attachmentsApi } from "@/lib/api/imports";
import { Section21Editor, Section22Editor, Section23Editor, Section24Editor, Section25Editor, Section26Editor, Section27Editor } from "@/components/report/SectionEditors";
import { PermitAttachmentPanel } from "@/components/report/PermitAttachment";
import { SectionNoteCard } from "@/components/report/SectionNoteCard";
import { PreFlightChecklist } from "@/components/report/PreFlightChecklist";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DocumentPreviewModal } from "@/components/ui/DocumentPreview";
import { EditReportModal } from "@/components/report/EditReportModal";
import { toast } from "@/components/ui/Toast";
import { Eye, PlusCircle, Pencil, Trash2, Clock } from "lucide-react";
import type { ValidateReportResponse, ReportFile } from "@/lib/api/types";

function getNextPeriodDates(startStr: string, endStr: string) {
  const [sy, sm, sd] = startStr.slice(0, 10).split('-').map(Number);
  const [ey, em, ed] = endStr.slice(0, 10).split('-').map(Number);

  let nextSm = sm + 1;
  let nextSy = sy;
  if (nextSm > 12) {
    nextSm = 1;
    nextSy += 1;
  }

  let nextEm = em + 1;
  let nextEy = ey;
  if (nextEm > 12) {
    nextEm = 1;
    nextEy += 1;
  }

  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    periodStart: `${nextSy}-${pad(nextSm)}-${pad(sd)}`,
    periodEnd: `${nextEy}-${pad(nextEm)}-${pad(ed)}`,
  };
}

const QUICK_JUMP_SECTIONS = [
  { id: "section-1", num: "1.0", label: "Catatan S1" },
  { id: "section-2-1", num: "2.1", label: "Jadwal" },
  { id: "section-2-2", num: "2.2", label: "Durasi Panggilan" },
  { id: "section-2-3", num: "2.3", label: "Device Mgmt" },
  { id: "section-2-4", num: "2.4", label: "Inspeksi" },
  { id: "section-2-5", num: "2.5", label: "Corrective" },
  { id: "section-2-6", num: "2.6", label: "Link" },
  { id: "section-2-7", num: "2.7", label: "Evidence" },
  { id: "section-permit", num: "Permit", label: "Izin Masuk" },
];

export default function ReportDetailPage(){
  const params=useParams<{id:string}>();
  const router = useRouter();
  const id=params.id;
  const [activeSec, setActiveSec] = useState<string>("section-2-1");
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
  const [hasPermit,setHasPermit]=useState(false);
  const [loading,setLoading]=useState(true);
  const [validating,setValidating]=useState(false);
  const [generating,setGenerating]=useState(false);
  const [error,setError]=useState<string|null>(null);
  const [genError,setGenError]=useState<string|null>(null);
  const [previewFile,setPreviewFile]=useState<ReportFile|null>(null);

  async function load(){
    try{
      setLoading(true);
      setError(null);
      const r = await reportsApi.get(id);
      setReport(r);
      const [aRes, fRes, sRes, pRes] = await Promise.allSettled([
        reportsApi.assembly(id),
        reportsApi.files(id),
        sectionApi.all(id),
        attachmentsApi.listPermit(id),
      ]);
      if (aRes.status === "fulfilled") setAssembly(aRes.value);
      if (fRes.status === "fulfilled") setFiles(fRes.value);
      if (sRes.status === "fulfilled") {
        setSections(sRes.value);
      } else {
        setSections({ schedules: [], durations: [], managements: [], inspections: [], corrective: [], scheduleLink: null, evidences: [] });
      }
      if (pRes.status === "fulfilled" && Array.isArray(pRes.value)) {
        setHasPermit(pRes.value.length > 0);
      }
    }catch(e:any){ setError(e.message);}finally{ setLoading(false);}
  }
  async function reloadSections(){
    try{
      const [a,s]=await Promise.all([reportsApi.assembly(id), sectionApi.all(id)]);
      setAssembly(a); setSections(s);
    }catch{}
  }
  useEffect(()=>{ load(); },[id]);

  useEffect(() => {
    const ids = QUICK_JUMP_SECTIONS.map(s => s.id);
    const handleScroll = () => {
      const scrollPos = window.scrollY + 180;
      for (let i = ids.length - 1; i >= 0; i--) {
        const el = document.getElementById(ids[i]);
        if (el && el.offsetTop <= scrollPos) {
          setActiveSec(ids[i]);
          break;
        }
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  async function doValidate(){
    setConfirmValidate(false);
    setValidating(true); setGenError(null);
    try{
      const v = await reportsApi.validate(id);
      setValidation(v);
      if (v.passed) {
        toast.success("Validasi berhasil! Seluruh seksi siap di-generate.");
      } else {
        toast.error(`Validasi belum lengkap (${v.overallStatus})`);
      }
    }catch(e:any){
      setGenError(e.message);
      toast.error(e.message);
    }finally{ setValidating(false);}
  }
  async function doGenerate(){
    if(generating) return;
    setConfirmGenerate(false);
    setGenerating(true); setGenError(null);
    try{
      const r=await reportsApi.generate(id);
      await load();
      setValidation(null);
      toast.success("File laporan DOCX resmi berhasil di-generate!");
    }catch(e:any){
      const msg=e.message;
      if(msg.includes("409")||msg.includes("GENERATION_IN_PROGRESS")) {
        setGenError("Generation already in progress (409). Please wait 2s and refresh.");
        toast.info("Proses generate sedang berjalan, mohon tunggu sebentar.");
      } else {
        setGenError(msg);
        toast.error(msg);
      }
    }finally{ setGenerating(false);}
  }
  const [snapshotting,setSnapshotting]=useState(false);
  const [confirmSnapshot,setConfirmSnapshot]=useState(false);
  const [confirmValidate,setConfirmValidate]=useState(false);
  const [confirmGenerate,setConfirmGenerate]=useState(false);
  async function doSnapshot(){
    setConfirmSnapshot(false);
    setSnapshotting(true); setGenError(null);
    try{
      await reportsApi.snapshot(id);
      await load();
      toast.success("Snapshot data master perangkat berhasil dibuat!");
    }
    catch(e:any){
      setGenError(e.message);
      toast.error(e.message);
    }
    finally{ setSnapshotting(false); }
  }
  const [pullingPrevious, setPullingPrevious] = useState(false);
  const [creatingNext, setCreatingNext] = useState(false);

  async function handleCreateNextPeriod() {
    if (!report) return;
    const nextDates = getNextPeriodDates(report.periodStart, report.periodEnd);
    const confirmMsg = `Buat Laporan Baru untuk Periode Berikutnya?\n\n` +
      `• Area: ${report.area}\n` +
      `• Periode: ${nextDates.periodStart} s.d. ${nextDates.periodEnd}\n\n` +
      `Sistem akan otomatis:\n` +
      `1. Membuat draft laporan periode baru\n` +
      `2. Mengambil snapshot master perangkat\n` +
      `3. Menarik data pemakaian bulan lalu (P-1) dari laporan ini\n\n` +
      `Lanjutkan?`;

    if (!window.confirm(confirmMsg)) return;

    setCreatingNext(true);
    setGenError(null);
    try {
      toast.info("1/3 Membuat laporan periode baru...");
      const newReport = await reportsApi.create({
        region: report.region,
        area: report.area,
        periodStart: nextDates.periodStart,
        periodEnd: nextDates.periodEnd,
        contractNumber: report.contractNumber || null,
      });

      toast.info("2/3 Membuat snapshot master perangkat...");
      await reportsApi.snapshot(newReport.id);

      toast.info("3/3 Menarik baseline kuota (P-1)...");
      try {
        await sectionApi.pullPrevious(newReport.id);
      } catch (pullErr) {
        console.warn("Pull previous note:", pullErr);
      }

      toast.success(`Laporan periode ${nextDates.periodStart} s.d. ${nextDates.periodEnd} berhasil dibuat!`);
      router.push(`/reports/${newReport.id}`);
    } catch (err: any) {
      const msg = err.message || "Gagal membuat laporan periode berikutnya";
      setGenError(msg);
      toast.error(msg);
    } finally {
      setCreatingNext(false);
    }
  }

  async function handlePullPrevious() {
    if (!window.confirm("Tarik data kuota (P-1) dari laporan periode sebelumnya? Nilai WiFi Prev, GSM Prev, dan Rencana Jadwal akan disalin otomatis.")) {
      return;
    }
    setPullingPrevious(true);
    setGenError(null);
    try {
      const res = await sectionApi.pullPrevious(id);
      if (!res.ok) {
        toast.info(res.message);
      } else {
        await reloadSections();
        toast.success(res.message);
      }
    } catch (e: any) {
      setGenError(`Gagal menarik data: ${e.message}`);
      toast.error(e.message);
    } finally {
      setPullingPrevious(false);
    }
  }
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function doDeleteReport() {
    setConfirmDelete(false);
    setDeleting(true);
    setGenError(null);
    try {
      await reportsApi.remove(id);
      toast.success("Laporan berhasil dihapus!");
      router.push("/reports");
    } catch (e: any) {
      const msg = e.message || "Gagal menghapus laporan.";
      setGenError(msg);
      toast.error(msg);
      setDeleting(false);
    }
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
  async function previewPdf(fileId: string){
    return reportsApi.preview(id, fileId);
  }

  if(loading) return <div className="space-y-6"><span className="sr-only">Loading report…</span><div className="h-8 w-56 rp-skeleton" /><div className="h-40 w-full rp-skeleton" /></div>;
  if(error) return <div className="space-y-6"><ErrorAlert message={`Failed to load: ${error}`} /></div>;
  if(!report) return <div className="p-6 text-sm text-slate-500">Report not found.</div>;

  const periodLabel=`${report.periodStart.slice(0,10)} s.d. ${report.periodEnd.slice(0,10)}`;
  const canAct = role === undefined || roleCan(role, "generate");
  const canValidateAct = role === undefined || roleCan(role, "validate");
  const canEdit = role === undefined || roleCan(role, "edit");
  const canDelete = role === undefined || roleCan(role, "delete");
  const canGenerate = report.status!=="ARCHIVED" && canAct;
  const canValidate = canValidateAct;
  const snapshotCount = (report.reportDevices && report.reportDevices.length > 0)
    ? report.reportDevices.length
    : (assembly?.devicesSnapshot?.length ?? assembly?.sections?.["2.1_preventive_schedules"]?.rows?.length ?? 0);

  return <div className="rp-animate-in space-y-6">
    <PageHeader
      title={report.title ?? "Monthly Report Region 1"}
      description={`Area ${report.area} • ${periodLabel}`}
      breadcrumbs={[{ label: "Laporan Bulanan", href: "/reports" }, { label: report.title ?? "Monthly Report Region 1" }]}
      actions={
        <div className="flex flex-wrap gap-2">
          {canEdit && (
            <Button
              variant="outline"
              onClick={() => setEditModalOpen(true)}
              aria-label="Edit report"
              className="border-slate-300 text-slate-700 hover:bg-slate-50"
              title="Ubah judul, tanggal periode, nomor kontrak, atau area laporan"
            >
              <Pencil className="mr-1.5 h-4 w-4 text-slate-500" />
              Edit
            </Button>
          )}
          {canAct && <Button variant="outline" onClick={()=>setConfirmSnapshot(true)} disabled={snapshotting} aria-label="Create snapshot">{snapshotting?"Memproses…":"Snapshot Perangkat"}</Button>}
          {canValidate && <Button variant="outline" onClick={()=>setConfirmValidate(true)} disabled={validating} aria-label="Validate report">{validating?"Memvalidasi…":"Validasi Laporan"}</Button>}
          {canAct && <Button onClick={()=>setConfirmGenerate(true)} disabled={generating||!canGenerate} aria-label="Generate DOCX">{generating?"Membuat dokumen…":"Generate"}</Button>}
          {canAct && (
            <Button
              variant="outline"
              onClick={handleCreateNextPeriod}
              disabled={creatingNext}
              className="border-sky-300 text-sky-700 hover:bg-sky-50 hover:text-sky-800"
              title="Buat laporan baru untuk periode berikutnya (+1 bulan), otomatis snapshot master perangkat, dan tarik data baseline P-1"
            >
              <PlusCircle className="mr-1.5 h-4 w-4 text-sky-600" />
              {creatingNext ? "Membuat..." : "Periode Berikutnya"}
            </Button>
          )}
          {canDelete && (
            <Button
              variant="outline"
              onClick={() => setConfirmDelete(true)}
              disabled={deleting}
              aria-label="Delete report"
              className="border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300"
              title="Hapus laporan ini secara permanen"
            >
              <Trash2 className="mr-1.5 h-4 w-4 text-rose-500" />
              {deleting ? "Menghapus..." : "Hapus"}
            </Button>
          )}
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

    {sections && (
      <PreFlightChecklist
        reportId={id}
        snapshotCount={snapshotCount}
        sections={sections}
        hasPermit={hasPermit}
        canEdit={!!canAct}
        onPullPrevious={handlePullPrevious}
        pullingPrevious={pullingPrevious}
      />
    )}

    {snapshotCount === 0 && (
      <Card className="border-amber-200 bg-amber-50">
        <CardContent className="pt-6 pb-6 text-center">
          <p className="text-sm font-semibold text-amber-900">Report ini belum memiliki Snapshot Perangkat</p>
          <p className="mt-1 text-xs text-amber-700">
            Form isian seksi 2.1 – 2.7 (Spreadsheet) akan aktif setelah data perangkat master di-snapshot ke report ini.
          </p>
          {canAct && (
            <Button
              className="mt-3 bg-amber-600 hover:bg-amber-700 text-white"
              onClick={() => setConfirmSnapshot(true)}
              disabled={snapshotting}
            >
              {snapshotting ? "Sedang Snapshot..." : "Buat Snapshot Sekarang"}
            </Button>
          )}
        </CardContent>
      </Card>
    )}

    {sections && snapshotCount > 0 && (
      <div className="space-y-6">
        {/* Quick Nav Jump Bar */}
        <div className="sticky top-14 z-20 flex items-center gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-white/95 p-1.5 shadow-xs backdrop-blur-xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="text-[11px] font-bold text-slate-500 px-2 shrink-0">Lompat Cepat:</span>
          {QUICK_JUMP_SECTIONS.map((s) => {
            const isActive = activeSec === s.id;
            return (
              <a
                key={s.id}
                href={`#${s.id}`}
                onClick={() => setActiveSec(s.id)}
                className={`px-2.5 py-1 text-xs rounded-lg border transition-all shrink-0 flex items-center ${
                  isActive
                    ? "bg-blue-600 text-white font-semibold border-blue-600 shadow-xs"
                    : "bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900 border-slate-200/80 font-medium"
                }`}
              >
                <span className={`font-mono text-[11px] mr-1 ${isActive ? "text-blue-100 font-bold" : "text-slate-400 font-semibold"}`}>
                  {s.num}
                </span>
                <span>{s.label}</span>
              </a>
            );
          })}
        </div>

        {/* Section 1 — Catatan Master & Grouping */}
        <div id="section-1" className="scroll-mt-28">
          <Card className="border-slate-200/90 shadow-2xs">
            <details className="group" open={Boolean(sections.notes?.["1.1"] || sections.notes?.["1.2"])}>
              <summary className="flex items-center justify-between p-4 cursor-pointer select-none hover:bg-slate-50/60 rounded-xl transition">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 border border-blue-200/80 px-2 py-0.5 rounded">
                    S1
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Section 1 — Catatan Master Perangkat & Grouping / Channel
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Catatan perubahan perangkat radio POC atau susunan grouping / channel (opsional, default kosong).
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {(sections.notes?.["1.1"] || sections.notes?.["1.2"]) && (
                    <span className="text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-200/80 px-2 py-0.5 rounded">
                      Ada Catatan
                    </span>
                  )}
                  <span className="text-xs text-slate-400 group-open:rotate-180 transition-transform">▼</span>
                </div>
              </summary>
              <CardContent className="pt-0 pb-4 space-y-4 border-t border-slate-100">
                <SectionNoteCard
                  reportId={id}
                  sectionKey="1.1"
                  title="Catatan Section 1.1 — Perubahan Master Perangkat"
                  description="Opsional — default kosong. Jika diisi, laporan resmi Word/PDF akan menandai opsi 'Ya' pada catatan perubahan alias/SN/IMEI dan mencetak penjelasan ini."
                  initialNote={sections.notes?.["1.1"]}
                  canEdit={!!canAct}
                  onSaved={reloadSections}
                />
                <SectionNoteCard
                  reportId={id}
                  sectionKey="1.2"
                  title="Catatan Section 1.2 — Perubahan Grouping / Channel"
                  description="Opsional — default kosong. Jika diisi, laporan resmi Word/PDF akan menandai opsi 'Ya' pada catatan perubahan grouping/channel dan mencetak penjelasan ini."
                  initialNote={sections.notes?.["1.2"]}
                  canEdit={!!canAct}
                  onSaved={reloadSections}
                />
              </CardContent>
            </details>
          </Card>
        </div>

        <div id="section-2-1" className="scroll-mt-28">
          <Section21Editor
            reportId={id}
            rows={(assembly?.sections?.["2.1_preventive_schedules"]?.rows ?? report.reportDevices ?? []).map((r: any) => ({
              ...r,
              reportDeviceId: r.reportDeviceId || r.id,
              ...((sections.schedules ?? []).find((s: any) => s.reportDeviceId === (r.reportDeviceId || r.id)) ?? {})
            }))}
            canEdit={!!canAct}
            onSaved={reloadSections}
            note={sections.notes?.["2.1"]}
          />
        </div>
        <div id="section-2-2" className="scroll-mt-28">
          <Section22Editor
            reportId={id}
            rows={(assembly?.sections?.["2.2_call_activities"]?.rows ?? report.reportDevices ?? []).map((r: any) => ({
              ...r,
              reportDeviceId: r.reportDeviceId || r.id,
              ...((sections.durations ?? []).find((s: any) => s.reportDeviceId === (r.reportDeviceId || r.id)) ?? {})
            }))}
            total={(assembly?.sections?.["2.2_call_activities"]?.totals?.totalRaw ?? null)}
            canEdit={!!canAct}
            onSaved={reloadSections}
            note={sections.notes?.["2.2"]}
          />
        </div>
        <div id="section-2-3" className="scroll-mt-28">
          <Section23Editor
            reportId={id}
            rows={(assembly?.sections?.["2.3_device_managements"]?.rows ?? report.reportDevices ?? []).map((r: any) => {
              const devId = r.reportDeviceId || r.id;
              const m = (sections.managements ?? []).find((s: any) => s.reportDeviceId === devId);
              const snap = (assembly?.devicesSnapshot ?? report.reportDevices ?? []).find((d: any) => (d.reportDeviceId || d.id) === devId);
              return {
                ...r,
                reportDeviceId: devId,
                ...(m ?? {}),
                subscribeNumber: snap?.subscribeNumber ?? snap?.subscribeNumberRaw ?? r.subscribeNumber ?? r.subscribeNumberRaw
              };
            })}
            canEdit={!!canAct}
            onSaved={reloadSections}
            note={sections.notes?.["2.3"]}
          />
        </div>
        <div id="section-2-4" className="scroll-mt-28">
          <Section24Editor
            reportId={id}
            rows={(assembly?.sections?.["2.4_preventive_inspections"]?.rows ?? report.reportDevices ?? []).map((r: any) => {
              const devId = r.reportDeviceId || r.id;
              const snap = (assembly?.devicesSnapshot ?? report.reportDevices ?? []).find((d: any) => (d.reportDeviceId || d.id) === devId);
              return {
                ...r,
                reportDeviceId: devId,
                subscribeNumber: snap?.subscribeNumber ?? snap?.subscribeNumberRaw ?? r.subscribeNumber ?? r.subscribeNumberRaw
              };
            })}
            canEdit={!!canAct}
            onSaved={reloadSections}
            note={sections.notes?.["2.4"]}
          />
        </div>
        <div id="section-2-5" className="scroll-mt-28">
          <Section25Editor
            reportId={id}
            rows={sections.corrective ?? []}
            devices={assembly?.devicesSnapshot ?? report?.reportDevices ?? []}
            canEdit={!!canAct}
            onSaved={reloadSections}
            note={sections.notes?.["2.5"]}
          />
        </div>
        <div id="section-2-6" className="scroll-mt-28">
          <Section26Editor
            reportId={id}
            link={sections.scheduleLink}
            canEdit={!!canAct}
            onSaved={reloadSections}
            note={sections.notes?.["2.6"]}
          />
        </div>
        <div id="section-2-7" className="scroll-mt-28">
          <Section27Editor
            reportId={id}
            devices={assembly?.devicesSnapshot?.length ? assembly.devicesSnapshot : (report?.reportDevices ?? [])}
            evidences={sections.evidences ?? []}
            canEdit={!!canAct}
            onSaved={reloadSections}
            note={sections.notes?.["2.7"]}
          />
        </div>
      </div>
    )}

    <div id="section-permit" className="scroll-mt-28">
      <PermitAttachmentPanel
        reportId={id}
        canManage={role === undefined || role === "ADMIN"}
        onPermitChange={(val) => setHasPermit(val)}
      />
    </div>

    <div id="section-snapshot">
      <Card><CardHeader><h2 className="text-sm font-semibold text-slate-900">Report Snapshot</h2><p className="text-xs text-slate-500">Historical snapshot — not current master devices. {snapshotCount} devices.</p></CardHeader>
        <CardContent>
          {!assembly? <p className="text-sm text-slate-500">Snapshot not loaded.</p> :
          <div className="rp-scroll overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-500"><th className="py-2">Alias</th><th>Subscribe</th><th>Serial</th><th>Radio</th></tr></thead><tbody>{(assembly.devicesSnapshot||[]).slice(0,13).map((d:any)=>(<tr key={d.reportDeviceId} className="border-t"><td className="py-1">{d.aliasRaw}</td><td className="font-mono">{d.subscribeNumber}</td><td className="font-mono">{d.serialNumber}</td><td>{d.radioType}</td></tr>))}</tbody></table></div>}
          <p className="mt-2 text-xs text-slate-500">This is SNAPSHOT DATA — mutations to master devices do not alter this report.</p>
        </CardContent>
      </Card>
    </div>

    <Card><CardHeader className="flex flex-row items-center justify-between"><h2 className="text-sm font-semibold text-slate-900">File Dokumen Diterbitkan (Generated Files)</h2></CardHeader>
      <CardContent>
        {files.length===0? <p className="text-sm text-slate-500">Belum ada file dokumen yang diterbitkan. Klik tombol Generate di atas untuk membuat dokumen resmi.</p> :
        <div className="space-y-2">{files.map(f=>(
          <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 p-3 text-sm">
            <div className="min-w-0"><div className="font-medium">{f.fileName}</div><div className="text-xs text-slate-500">v{report.reportVersion} • {f.fileSize? `${(f.fileSize/1024).toFixed(0)} KB` : ""} • {new Date(f.createdAt).toLocaleDateString("id-ID")} • hash {f.templateVersion.slice(0,8)}</div></div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={()=>setPreviewFile(f)} aria-label={`Preview ${f.fileName}`}><Eye size={14} aria-hidden="true" />Pratinjau</Button>
              <Button size="sm" onClick={()=>download(f.id, f.fileName)} aria-label={`Download ${f.fileName}`}>Unduh Word</Button>
              <Button size="sm" variant="outline" onClick={()=>downloadPdf(f.id, f.fileName)} aria-label={`Download PDF ${f.fileName}`}>Unduh PDF</Button>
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
    {previewFile && (
      <DocumentPreviewModal
        open={!!previewFile}
        title={`Preview ${previewFile.fileName}`}
        fileName={previewFile.fileName}
        loadPreview={() => previewPdf(previewFile.id)}
        onClose={() => setPreviewFile(null)}
        onDownload={() => downloadPdf(previewFile.id, previewFile.fileName)}
      />
    )}
    <EditReportModal
      open={editModalOpen}
      report={report}
      onClose={() => setEditModalOpen(false)}
      onSuccess={(updated) => {
        setReport((prev: any) => prev ? { ...prev, ...updated } : updated);
        load();
      }}
    />
    <ConfirmDialog
      open={confirmDelete}
      title="Konfirmasi Hapus Laporan"
      message={`Apakah Anda yakin ingin menghapus laporan Area ${report.area} (${periodLabel})? Seluruh data seksi 2.1 - 2.7, riwayat file generated, dan bukti foto terkait laporan ini akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`}
      confirmLabel="Hapus Laporan"
      variant="destructive"
      onConfirm={doDeleteReport}
      onCancel={() => setConfirmDelete(false)}
    />
  </div>;
}

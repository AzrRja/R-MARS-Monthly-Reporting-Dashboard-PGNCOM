"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { reportsApi, type TemplateIdentity, type AreaOption } from "@/lib/api/reports";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ErrorAlert } from "@/components/ui/ErrorAlert";

const SEG_LABELS = ["Segmen 1", "Segmen 2", "Segmen 3", "Tahun"] as const;

const REPORT_TITLE = "Monthly Report Region 1";

export default function NewReportPage(){
  const router=useRouter();
  const [region,setRegion]=useState("REGION I");
  const [area,setArea]=useState("LAMPUNG");
  const title = REPORT_TITLE;
  const [areas,setAreas]=useState<AreaOption[]>([]);
  const [areasErr,setAreasErr]=useState<string|null>(null);
  const [areasLoading,setAreasLoading]=useState(true);
  const [periodStart,setPeriodStart]=useState("2026-08-21");
  const [periodEnd,setPeriodEnd]=useState("2026-09-20");
  const [segments,setSegments]=useState(["061200","PK/HK.02","OMM","2024"]);
  const [template,setTemplate]=useState<TemplateIdentity|null>(null);
  const [tplErr,setTplErr]=useState<string|null>(null);
  const [err,setErr]=useState<string|null>(null);
  const [loading,setLoading]=useState(false);

  useEffect(()=>{ reportsApi.template().then(setTemplate).catch((e:any)=>setTplErr(e.message)); },[]);
  useEffect(()=>{
    reportsApi.areas()
      .then((list)=>{ setAreas(list); if (list.length>0 && !list.some(a=>a.code===area)) setArea(list[0].code); })
      .catch((e:any)=>setAreasErr(e.message))
      .finally(()=>setAreasLoading(false));
  },[]);

  const trimmed = segments.map(s=>s.trim());
  const contractNumber = trimmed.length === 4 ? `${trimmed[0]}.${trimmed[1]}/${trimmed[2]}/${trimmed[3]}` : trimmed.join(".");
  const contractValid = segments.every(s=>s.trim().length>0);
  const periodValid = periodStart && periodEnd && periodStart <= periodEnd;

  async function submit(e:React.FormEvent){
    e.preventDefault(); setLoading(true); setErr(null);
    try{
      const r=await reportsApi.create({ region, area, periodStart, periodEnd, contractNumber });
      router.push(`/reports/${r.id}`);
    }catch(e:any){setErr(e.message);}finally{setLoading(false);}
  }

  const inputCls="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm transition-colors focus:border-blue-500 focus:outline-none";
  return <div className="rp-animate-in max-w-xl space-y-6">
    <h1 className="text-lg font-semibold tracking-tight text-slate-900">Buat Laporan Bulanan Baru</h1>
    <Card><CardContent className="p-4">
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-sm"><span className="text-slate-600">Judul Report</span>
          <input aria-label="Judul Report" value={title} readOnly className={`${inputCls} bg-slate-100 text-slate-700`} title="Dibuat otomatis oleh sistem — tidak dapat diedit manual" /></label>
        <label className="block text-sm"><span className="text-slate-600">Wilayah / Region</span>
          <input value={region} onChange={e=>setRegion(e.target.value)} className={inputCls} required /></label>
        <label className="block text-sm"><span className="text-slate-600">Area Kerja</span>
          {areasLoading
            ? <div className="text-xs text-slate-500 mt-1">Memuat area…</div>
            : areasErr
              ? <div className="text-xs text-red-600 mt-1">Gagal memuat area: {areasErr}</div>
              : areas.length === 0
                ? <div className="text-xs text-slate-500 mt-1">Tidak ada data area tersedia.</div>
                : <select aria-label="Select area" value={area} onChange={e=>setArea(e.target.value)} className={inputCls} required>
                    {areas.map(a=><option key={a.id} value={a.code}>{a.name}</option>)}
                  </select>}</label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-sm"><span className="text-slate-600">Tanggal Mulai Periode</span>
            <input aria-label="Period start" type="date" value={periodStart} onChange={e=>setPeriodStart(e.target.value)} className={inputCls} required /></label>
          <label className="block text-sm"><span className="text-slate-600">Tanggal Selesai Periode</span>
            <input aria-label="Period end" type="date" value={periodEnd} onChange={e=>setPeriodEnd(e.target.value)} className={inputCls} required /></label>
        </div>
        {!periodValid && <div className="text-xs text-amber-700">Tanggal akhir periode harus sama atau setelah tanggal mulai periode. (Period end must be on or after period start.)</div>}
        <div>
          <span className="text-sm text-slate-600">Nomor Kontrak (Contract Number)</span>
          <div className="mt-1 grid grid-cols-4 gap-2">
            {segments.map((s,i)=>(
              <input key={i} aria-label={`Contract ${SEG_LABELS[i]}`} value={s} onChange={e=>{const next=[...segments]; next[i]=e.target.value; setSegments(next);}} className="rounded-md border border-slate-300 bg-white px-2 py-2 text-sm font-mono transition-colors focus:border-blue-500 focus:outline-none" required />
            ))}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono">{contractNumber}</div>
        </div>
        <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm space-y-1" aria-label="Template identity (read-only)">
          <div className="font-medium">Template Dokumen Resmi (read-only)</div>
          {tplErr && <div className="text-xs text-red-600">Gagal memuat metadata template: {tplErr}</div>}
          {!template && !tplErr && <div className="text-xs text-slate-500">Memuat template…</div>}
          {template && <>
            <div className="font-medium text-slate-800">{template.templateName}</div>
            <div className="text-xs text-slate-500">Versi {template.templateVersion}</div>
            <div className="text-xs font-mono text-slate-500">SHA-256 {template.shortHash}</div>
          </>}
        </div>
        {err && <ErrorAlert message={err} />}
        <Button type="submit" aria-label="Create Report" disabled={loading || !contractValid || !periodValid || !template || areasLoading || areas.length===0}>{loading?"Membuat laporan…":"Buat Laporan (Create Report)"}</Button>
      </form>
    </CardContent></Card>
    <p className="text-xs text-slate-500">Identitas template divalidasi di server. Snapshot perangkat dibuat otomatis setelah laporan tersimpan.</p>
  </div>;
}

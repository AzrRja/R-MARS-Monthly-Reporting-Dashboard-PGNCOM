"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { reportsApi } from "@/lib/api/reports";
import { authApi } from "@/lib/api/auth";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { Report, ReportFile } from "@/lib/api/types";

export default function DashboardPage(){
  const router = useRouter();
  useEffect(()=>{
    authApi.me().catch((e:any)=>{
      if (e?.message?.includes("401") || e?.message?.includes("Unauthorized")) router.push("/login");
    });
  },[router]);
  const [reports,setReports]=useState<Report[]>([]);
  const [files,setFiles]=useState<ReportFile[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState<string|null>(null);
  useEffect(()=>{ (async()=>{
    try{
      const r=await reportsApi.list();
      setReports(r);
      const all: ReportFile[]=[];
      for(const rep of r.slice(0,5)){
        try{ const f=await reportsApi.files(rep.id); all.push(...f);}catch{}
      }
      setFiles(all.sort((a,b)=> new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime()).slice(0,5));
    }catch(e:any){ setError(e.message);}finally{ setLoading(false);}
  })(); },[]);
  if(loading) return <div className="p-6 text-sm text-slate-500">Loading dashboard…</div>;
  if(error) return <div role="alert" className="p-6 text-sm text-red-600">Failed to load: {error}</div>;
  if(reports.length===0) return <div className="p-6 text-sm text-slate-600">Belum ada monthly report.<Link href="/reports" className="ml-2 text-emerald-600 underline">Buat report</Link></div>;
  const total=reports.length;
  const draft=reports.filter(r=>r.status==="DRAFT").length;
  const generated=reports.filter(r=>r.status==="GENERATED").length;
  const review=reports.filter(r=>r.status==="REVIEW").length;
  return <div className="space-y-6">
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <Card><CardContent className="p-4"><div className="text-xs text-slate-500">Total Reports</div><div className="text-2xl font-semibold">{total}</div></CardContent></Card>
      <Card><CardContent className="p-4"><div className="text-xs text-slate-500">Draft</div><div className="text-2xl font-semibold">{draft}</div></CardContent></Card>
      <Card><CardContent className="p-4"><div className="text-xs text-slate-500">Review</div><div className="text-2xl font-semibold">{review}</div></CardContent></Card>
      <Card><CardContent className="p-4"><div className="text-xs text-slate-500">Generated</div><div className="text-2xl font-semibold">{generated}</div></CardContent></Card>
    </div>
    <Card>
      <CardHeader className="flex flex-row items-center justify-between"><h2 className="font-medium">Recent Reports</h2><Link href="/reports" className="text-sm text-emerald-600">View all</Link></CardHeader>
      <CardContent><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-slate-500"><th className="py-2">Period</th><th>Region</th><th>Area</th><th>Status</th><th>Version</th><th>Action</th></tr></thead><tbody>{reports.slice(0,5).map(r=>(<tr key={r.id} className="border-t"><td className="py-2">{r.periodStart.slice(0,10)} → {r.periodEnd.slice(0,10)}</td><td>{r.region}</td><td>{r.area}</td><td><Badge status={r.status}/></td><td>v{r.reportVersion}</td><td><Link href={`/reports/${r.id}`} className="text-emerald-600">View</Link></td></tr>))}</tbody></table></div></CardContent>
    </Card>
    <Card>
      <CardHeader><h2 className="font-medium">Recent Generated Files</h2></CardHeader>
      <CardContent>{files.length===0? <div className="text-sm text-slate-500">No generated files yet.</div> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-slate-500"><th className="py-2">Filename</th><th>Size</th><th>Created</th></tr></thead><tbody>{files.map(f=>(<tr key={f.id} className="border-t"><td className="py-2 truncate max-w-xs">{f.fileName}</td><td>{f.fileSize? `${(f.fileSize/1024).toFixed(0)} KB` : "-"}</td><td>{new Date(f.createdAt).toLocaleDateString()}</td></tr>))}</tbody></table></div>}</CardContent>
    </Card>
    <Card>
      <CardHeader><h2 className="font-medium">Validation Overview</h2></CardHeader>
      <CardContent><p className="text-sm text-slate-600">Per-report validation available on report detail page. Section 2.3 is BLOCKED_WITH_RAW (expected); sections 2.1, 2.2, 2.4–2.7 READY/READY_WITH_CAVEATS.</p><Link href="/reports" className="text-sm text-emerald-600">Open Reports → Validate</Link></CardContent>
    </Card>
  </div>;
}

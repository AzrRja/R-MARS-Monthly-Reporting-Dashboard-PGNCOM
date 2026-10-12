"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { reportsApi } from "@/lib/api/reports";
import { authApi, roleCan } from "@/lib/api/auth";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { Report } from "@/lib/api/types";

export default function ReportsPage(){
  const router = useRouter();
  const [reports,setReports]=useState<Report[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState<string|null>(null);
  const [area,setArea]=useState("");
  const [status,setStatus]=useState("");
  const [role,setRole]=useState<string|undefined>("ADMIN");
  useEffect(()=>{
    authApi.me()
      .then(u=>setRole(u.role))
      .catch((e:any)=>{
        if (e?.message?.includes("401") || e?.message?.includes("Unauthorized")) {
          router.push("/login");
        }
      });
  },[router]);
  useEffect(()=>{(async()=>{try{setLoading(true);const r=await reportsApi.list();setReports(r);}catch(e:any){setError(e.message);}finally{setLoading(false);}})();},[]);
  if(loading) return <div className="p-6 text-sm text-slate-500">Loading reports…</div>;
  if(error) return <div role="alert" className="p-6 text-sm text-red-600">Failed to load: {error}</div>;
  const filtered=reports.filter(r=> (!area||r.area===area) && (!status||r.status===status));
  const canCreate = role === undefined || role === "ADMIN";
  return <div className="space-y-4">
    <div className="flex items-center justify-between"><h1 className="text-xl font-semibold">Monthly Reports</h1>{canCreate && <Link href="/reports/new"><Button>+ Create Report</Button></Link>}</div>
    <div className="flex gap-2">
      <select value={area} onChange={e=>setArea(e.target.value)} className="border rounded px-2 py-1 text-sm" aria-label="Filter area"><option value="">All Areas</option><option>LAMPUNG</option><option>MEDAN</option><option>BATAM</option></select>
      <select value={status} onChange={e=>setStatus(e.target.value)} className="border rounded px-2 py-1 text-sm" aria-label="Filter status"><option value="">All Status</option><option>DRAFT</option><option>REVIEW</option><option>GENERATED</option><option>ARCHIVED</option></select>
    </div>
    {filtered.length===0? <Card><CardContent className="p-6 text-sm text-slate-500">No reports match filter.</CardContent></Card> :
    <Card><CardContent className="p-0"><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-slate-500"><th className="px-4 py-2">Period</th><th>Region</th><th>Area</th><th>Status</th><th>Version</th><th>Generated</th><th>Actions</th></tr></thead><tbody>{filtered.map(r=>(
      <tr key={r.id} className="border-t"><td className="px-4 py-2">{r.periodStart.slice(0,10)} → {r.periodEnd.slice(0,10)}</td><td>{r.region}</td><td>{r.area}</td><td><Badge status={r.status}/></td><td>v{r.reportVersion}</td><td>{r.generatedAt? new Date(r.generatedAt).toLocaleDateString(): "-"}</td>
      <td className="px-4 py-2 flex gap-2"><Link href={`/reports/${r.id}`} className="text-emerald-600">View</Link>{r.status!=="ARCHIVED" && <Link href={`/reports/${r.id}`} className="text-slate-600">Generate</Link>}</td></tr>
    ))}</tbody></table></div></CardContent></Card>}
  </div>;
}

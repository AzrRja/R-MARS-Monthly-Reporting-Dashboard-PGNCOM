"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { auditApi } from "@/lib/api/imports";
import { authApi } from "@/lib/api/auth";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import type { AuditLog } from "@/lib/api/types";

export default function AuditPage(){
  const router = useRouter();
  const [items,setItems]=useState<AuditLog[]>([]);
  const [total,setTotal]=useState(0);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState<string|null>(null);
  const [action,setAction]=useState("");

  const load = useCallback(async () => {
    try{
      setLoading(true);
      const r = await auditApi.list(action ? { action } : {});
      setItems(r.items); setTotal(r.total);
    }catch(e:any){ setError(e.message); }
    finally{ setLoading(false); }
  },[action]);

  useEffect(()=>{
    authApi.me().catch((e:any)=>{
      if (e?.message?.includes("401") || e?.message?.includes("Unauthorized")) router.push("/login");
    });
  },[router]);
  useEffect(()=>{ load(); },[load]);

  if(loading) return <div className="space-y-6"><span className="sr-only">Loading audit trail…</span><PageHeader title="Audit Trail" description="Append-only actor/action log across imports, conflicts, and reports." /><Card><CardContent className="p-4"><SkeletonRows rows={6} /></CardContent></Card></div>;
  if(error) return <div className="space-y-6"><PageHeader title="Audit Trail" description="Append-only actor/action log across imports, conflicts, and reports." /><ErrorAlert message={`Failed to load: ${error}`} /></div>;
  return <div className="rp-animate-in space-y-6">
    <PageHeader title="Audit Trail" description="Append-only actor/action log across imports, conflicts, and reports." actions={
      <>
        <select aria-label="Filter action" value={action} onChange={e=>setAction(e.target.value)} className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm transition-colors focus:border-blue-500 focus:outline-none">
          <option value="">All actions</option>
          <option>IMPORT_PREVIEW</option><option>IMPORT_EXECUTED</option><option>IMPORT_REUSED</option>
          <option>CONFLICT_DETECTED</option><option>CONFLICT_RESOLVED</option>
          <option>REPORT_VALIDATED</option><option>REPORT_GENERATED</option><option>REPORT_ARCHIVED</option>
        </select>
        <Button size="sm" variant="outline" onClick={load}>Refresh</Button>
      </>
    } />
    <Card><CardHeader><p className="text-xs text-slate-500">Append-only. {total} records. Actor, action, entity, timestamp, result.</p></CardHeader>
    <CardContent className="p-0">{items.length===0
      ? <div className="p-6 text-sm text-slate-500">No audit records.</div>
      : <div className="rp-scroll overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-500"><th className="px-4 py-2">Actor</th><th>Action</th><th>Entity</th><th>Result</th><th>Time</th></tr></thead><tbody>{items.map(a=>{
      let result = "-";
      try { const m = a.metadata ? JSON.parse(a.metadata) : null; result = m?.result ?? "-"; } catch {}
      return (
      <tr key={a.id} className="border-t border-slate-100 transition-colors hover:bg-slate-50/60">
        <td className="px-4 py-2 font-mono text-xs">{a.actorUserId} ({a.actorRole})</td>
        <td><Badge status={a.action} /></td>
        <td className="font-mono text-xs">{a.entityType}:{a.entityId.slice(0,12)}</td>
        <td className="text-xs">{result}</td>
        <td className="text-xs text-slate-500">{new Date(a.createdAt).toLocaleString()}</td>
      </tr>);})}</tbody></table></div>}</CardContent></Card>
  </div>;
}

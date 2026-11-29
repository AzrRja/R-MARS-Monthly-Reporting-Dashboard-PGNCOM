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
  useEffect(()=>{
    let cancelled = false;
    auditApi.list(action ? { action } : {})
      .then((r) => {
        if (!cancelled) {
          setItems(r.items);
          setTotal(r.total);
          setError(null);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  },[action]);

  if(loading) return <div className="space-y-6"><span className="sr-only">Loading audit trail… Memuat log audit…</span><PageHeader title="Log Audit Sistem" description="Catatan riwayat aktivitas pengguna, import, perubahan data, dan penerbitan laporan (Audit Trail)." /><Card><CardContent className="p-4"><SkeletonRows rows={6} /></CardContent></Card></div>;
  if(error) return <div className="space-y-6"><PageHeader title="Log Audit Sistem" description="Catatan riwayat aktivitas pengguna, import, perubahan data, dan penerbitan laporan (Audit Trail)." /><ErrorAlert message={`Gagal memuat log audit: ${error}`} /></div>;
  return <div className="rp-animate-in space-y-6">
    <PageHeader title="Log Audit Sistem" description="Catatan riwayat aktivitas pengguna, import, perubahan data, dan penerbitan laporan (Audit Trail)." actions={
      <>
        <select aria-label="Filter action" value={action} onChange={e=>setAction(e.target.value)} className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm transition-colors focus:border-blue-500 focus:outline-none">
          <option value="">Semua Aksi</option>
          <option>IMPORT_PREVIEW</option><option>IMPORT_EXECUTED</option><option>IMPORT_REUSED</option>
          <option>CONFLICT_DETECTED</option><option>CONFLICT_RESOLVED</option>
          <option>REPORT_VALIDATED</option><option>REPORT_GENERATED</option><option>REPORT_ARCHIVED</option>
        </select>
        <Button size="sm" variant="outline" onClick={load}>Muat Ulang</Button>
      </>
    } />
    <Card><CardHeader><p className="text-xs text-slate-500">Append-only (catatan permanen). Total {total} rekaman aktivitas. Aktor, aksi, entitas, waktu, dan hasil.</p></CardHeader>
    <CardContent className="p-0">{items.length===0
      ? <div className="p-6 text-sm text-slate-500">Belum ada catatan log audit.</div>
      : <div className="rp-scroll overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-500"><th className="px-4 py-2">Pengguna / Aktor</th><th>Aksi</th><th>Entitas Target</th><th>Hasil</th><th>Waktu Kejadian</th></tr></thead><tbody>{items.map(a=>{
      let result = "-";
      try { const m = a.metadata ? JSON.parse(a.metadata) : null; result = m?.result ?? "-"; } catch {}
      return (
      <tr key={a.id} className="border-t border-slate-100 transition-colors hover:bg-slate-50/60">
        <td className="px-4 py-2 font-mono text-xs">{a.actorUserId} ({a.actorRole})</td>
        <td><Badge status={a.action} /></td>
        <td className="font-mono text-xs">{a.entityType}:{a.entityId.slice(0,12)}</td>
        <td className="text-xs">{result}</td>
        <td className="text-xs text-slate-500">{new Date(a.createdAt).toLocaleString("id-ID")}</td>
      </tr>);})}</tbody></table></div>}</CardContent></Card>
  </div>;
}

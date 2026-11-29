"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { importsApi, auditApi } from "@/lib/api/imports";
import { authApi } from "@/lib/api/auth";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { StatusNotice } from "@/components/ui/StatusNotice";
import type { ConflictRecord, AuditLog } from "@/lib/api/types";

type Row = ConflictRecord & { sourceName: string; importId: string };

function codeOf(fieldName: string): string {
  const m = /^MASTER_DATA_CONFLICT:([A-Z0-9_]+)$/.exec(fieldName);
  if (m) return m[1];
  if (fieldName.startsWith("FILE_SOURCE_CONFLICT")) return "FILE_SOURCE";
  return fieldName;
}

function conflictType(fieldName: string): string {
  if (fieldName.startsWith("MASTER_DATA_CONFLICT")) return "MASTER_DATA_CONFLICT";
  if (fieldName.startsWith("FILE_SOURCE_CONFLICT")) return "FILE_SOURCE_CONFLICT";
  return "DOMAIN_AMBIGUITY";
}

export default function ConflictsPage(){
  const router = useRouter();
  const [rows,setRows]=useState<Row[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState<string|null>(null);
  const [role,setRole]=useState<string|undefined>(undefined);
  const [resolving,setResolving]=useState<string|null>(null);
  const [notice,setNotice]=useState<string|null>(null);
  const [auditByConflict,setAuditByConflict]=useState<Record<string, AuditLog[]>>({});

  const load = useCallback(async () => {
    try {
      const logs = await importsApi.list();
      const all = logs.flatMap(l => (l.conflictRecords||[]).map((c:any)=>({...c, sourceName: l.sourceName, importId: l.id})));
      setRows(all);
      const resolved = all.filter((c: Row) => c.resolution !== "UNRESOLVED");
      const entries: Record<string, AuditLog[]> = {};
      for (const c of resolved.slice(0, 20)) {
        try {
          const a = await auditApi.forEntity("ConflictRecord", c.id);
          entries[c.id] = a.items;
        } catch {}
      }
      setAuditByConflict(entries);
    } catch(e:any){ setError(e.message); }
    finally{ setLoading(false); }
  }, []);

  useEffect(()=>{
    authApi.me().then(u=>setRole(u.role)).catch((e:any)=>{
      if (e?.message?.includes("401") || e?.message?.includes("Unauthorized")) router.push("/login");
    });
  },[router]);
  useEffect(()=>{ load(); },[load]);

  async function resolve(row: Row, resolution: "KEEP_EXISTING" | "ACCEPT_SOURCE" | "MARK_AS_REVIEWED"){
    if (resolution === "ACCEPT_SOURCE") {
      const ok = window.confirm("Accept source values and update master device? Historical report snapshots will not be modified.");
      if (!ok) return;
    }
    setResolving(row.id); setNotice(null);
    try{
      const r = await importsApi.resolveConflict(row.importId, row.id, resolution);
      setNotice(`Conflict ${r.conflictId} → ${r.result} (${r.resolution}). Historical snapshots unchanged.`);
      await load();
    }catch(e:any){ setNotice(`Failed: ${e.message}`); }
    finally{ setResolving(null); }
  }

  const canResolve = role === "ADMIN" || role === "PIC";

  if(loading) return <div className="space-y-6"><span className="sr-only">Loading conflicts… Memuat konflik…</span><PageHeader title="Konflik Data" description="Resolusi ketidaksesuaian data master dan laporan historis (Conflicts)." /><Card><CardContent className="p-4"><SkeletonRows rows={5} /></CardContent></Card></div>;
  if(error) return <div className="space-y-6"><PageHeader title="Konflik Data" description="Resolusi ketidaksesuaian data master dan laporan historis (Conflicts)." /><ErrorAlert message={`Gagal memuat konflik: ${error}`} /></div>;
  if(rows.length===0) return <div className="space-y-6"><PageHeader title="Konflik Data" description="Resolusi ketidaksesuaian data master dan laporan historis (Conflicts)." /><Card><CardContent className="p-6 text-sm text-slate-500">Tidak ada konflik data master. No conflicts. B04, B05, B06, B13b, SKU/SKUD, 0000175 remain TBD.</CardContent></Card></div>;
  return <div className="rp-animate-in space-y-6"><PageHeader title="Konflik Data" description="Resolusi ketidaksesuaian data master dan laporan historis (Conflicts)." />
    <p className="text-xs text-slate-500">Explicit resolution only. B04, B05, B06, B13b, SKU/SKUD, 0000175 remain blocked — not auto-corrected. Historical report snapshots will not be modified.</p>
    {notice && <StatusNotice message={notice} />}
    <Card><CardContent className="p-0"><div className="rp-scroll overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-500"><th className="px-4 py-2">Kode</th><th>Field</th><th>Tipe</th><th>Data Eksisting</th><th>Data Masuk</th><th>Status</th><th>Penyelesaian</th><th>Aksi</th></tr></thead><tbody>{rows.map((r)=>(
      <tr key={r.id} className="border-t border-slate-100 transition-colors hover:bg-slate-50/60">
        <td className="px-4 py-2 font-mono">{codeOf(r.fieldName)}</td>
        <td className="px-4 py-2">{r.fieldName}</td>
        <td className="px-2"><Badge status={conflictType(r.fieldName)} /></td>
        <td className="font-mono">{r.existingValue ?? "-"}</td>
        <td className="font-mono">{r.sourceValue ?? "-"}</td>
        <td><Badge status={r.resolution} /></td>
        <td className="text-xs text-slate-500">{r.resolvedBy ? `${r.resolvedBy} • ${r.resolvedAt ? new Date(r.resolvedAt).toLocaleString() : ""}` : (auditByConflict[r.id]?.[0] ? `${auditByConflict[r.id][0].actorUserId} • ${new Date(auditByConflict[r.id][0].createdAt).toLocaleString()}` : "-")}</td>
        <td className="px-4 py-2">
          {r.resolution === "UNRESOLVED" && canResolve ? (
            <div className="flex flex-wrap gap-1">
              <Button size="sm" variant="outline" disabled={resolving===r.id} onClick={()=>resolve(r,"KEEP_EXISTING")} aria-label={`Keep existing for ${r.id}`}>Keep</Button>
              <Button size="sm" disabled={resolving===r.id} onClick={()=>resolve(r,"ACCEPT_SOURCE")} aria-label={`Accept source for ${r.id}`}>Accept source</Button>
              <Button size="sm" variant="outline" disabled={resolving===r.id} onClick={()=>resolve(r,"MARK_AS_REVIEWED")} aria-label={`Mark reviewed for ${r.id}`}>Reviewed</Button>
            </div>
          ) : <span className="text-xs text-slate-400">{r.resolution === "UNRESOLVED" ? "VIEWER read-only" : r.resolutionType ?? r.resolution}</span>}
        </td>
      </tr>
    ))}</tbody></table></div></CardContent></Card>
  </div>;
}

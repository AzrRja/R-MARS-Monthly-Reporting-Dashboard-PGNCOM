"use client";
import { useEffect, useState } from "react";
import { Files } from "lucide-react";
import { reportsApi } from "@/lib/api/reports";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import { apiDownload } from "@/lib/api/client";
import type { ReportFile } from "@/lib/api/types";
export default function FilesPage(){
  const [files,setFiles]=useState<(ReportFile & {reportArea?:string})[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState<string|null>(null);
  const [dlError,setDlError]=useState<string|null>(null);
  useEffect(()=>{(async()=>{
    try{
      const reports=await reportsApi.list();
      const all: (ReportFile & {reportArea?:string})[]=[];
      for(const r of reports){
        try{ const f=await reportsApi.files(r.id); f.forEach(x=> all.push({...x, reportArea: r.area})); }catch{}
      }
      all.sort((a,b)=> new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime());
      setFiles(all);
    }catch(e:any){ setError(e.message);}finally{ setLoading(false);}
  })();},[]);
  async function download(f: ReportFile){
    setDlError(null);
    try{ const blob=await apiDownload(`/reports/${f.reportId}/files/${f.id}`); const url=URL.createObjectURL(blob); const a=document.createElement("a"); a.href=url; a.download=f.fileName; a.click(); URL.revokeObjectURL(url);}catch(e:any){ setDlError(`Download failed: ${e.message}`);}
  }
  if(loading) return <div className="space-y-6"><span className="sr-only">Loading files…</span><PageHeader title="Generated Files" description="Generated DOCX/PDF artifacts across reports." /><Card><CardContent className="p-4"><SkeletonRows rows={6} /></CardContent></Card></div>;
  if(error) return <div className="space-y-6"><PageHeader title="Generated Files" description="Generated DOCX/PDF artifacts across reports." /><ErrorAlert message={`Failed to load: ${error}`} /></div>;
  return <div className="rp-animate-in space-y-6">
    <PageHeader title="Generated Files" description="Generated DOCX/PDF artifacts across reports." actions={files.length>0 && <span className="text-xs text-slate-500">{files.length} files</span>} />
    {dlError && <ErrorAlert message={dlError} />}
    {files.length===0
      ? <Card><CardContent><EmptyState icon={<Files size={22} aria-hidden="true" />} title="No generated files." description="Generated reports will appear here." /></CardContent></Card>
      : <Card><CardContent className="p-0"><div className="rp-scroll overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-500"><th className="px-4 py-2">Filename</th><th>Report</th><th>Version</th><th>Size</th><th>Created</th><th>Action</th></tr></thead><tbody>{files.map(f=>(
        <tr key={f.id} className="border-t border-slate-100 transition-colors hover:bg-slate-50/60"><td className="max-w-xs truncate px-4 py-2">{f.fileName}</td><td>{f.reportArea||f.reportId.slice(0,6)}</td><td>{f.templateVersion.slice(0,8)}</td><td className="tabular-nums">{f.fileSize? `${(f.fileSize/1024).toFixed(0)} KB` : "-"}</td><td className="tabular-nums">{new Date(f.createdAt).toLocaleDateString()}</td><td><Button size="sm" onClick={()=>download(f)} aria-label={`Download ${f.fileName}`}>Download</Button></td></tr>
      ))}</tbody></table></div></CardContent></Card>}
    <p className="text-xs text-slate-500">Download uses reportId + fileId (compound ownership). No filesystem path exposed.</p>
  </div>;
}

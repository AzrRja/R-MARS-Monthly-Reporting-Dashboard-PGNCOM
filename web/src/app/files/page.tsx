"use client";
import { useEffect, useState } from "react";
import { reportsApi } from "@/lib/api/reports";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { apiDownload } from "@/lib/api/client";
import type { ReportFile } from "@/lib/api/types";
export default function FilesPage(){
  const [files,setFiles]=useState<(ReportFile & {reportArea?:string})[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState<string|null>(null);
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
    try{ const blob=await apiDownload(`/reports/${f.reportId}/files/${f.id}`); const url=URL.createObjectURL(blob); const a=document.createElement("a"); a.href=url; a.download=f.fileName; a.click(); URL.revokeObjectURL(url);}catch(e:any){ alert(e.message);}
  }
  if(loading) return <div className="p-6 text-sm text-slate-500">Loading files…</div>;
  if(error) return <div role="alert" className="p-6 text-sm text-red-600">Failed to load: {error}</div>;
  if(files.length===0) return <div className="p-6 text-sm text-slate-500">No generated files.</div>;
  return <div className="space-y-4"><h1 className="text-xl font-semibold">Generated Files</h1>
    <Card><CardContent className="p-0"><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-slate-500"><th className="px-4 py-2">Filename</th><th>Report</th><th>Version</th><th>Size</th><th>Created</th><th>Action</th></tr></thead><tbody>{files.map(f=>(
      <tr key={f.id} className="border-t"><td className="px-4 py-2 truncate max-w-xs">{f.fileName}</td><td>{(f as any).reportArea||f.reportId.slice(0,6)}</td><td>{f.templateVersion.slice(0,8)}</td><td>{f.fileSize? `${(f.fileSize/1024).toFixed(0)} KB` : "-"}</td><td>{new Date(f.createdAt).toLocaleDateString()}</td><td><Button size="sm" onClick={()=>download(f)} aria-label={`Download ${f.fileName}`}>Download</Button></td></tr>
    ))}</tbody></table></div></CardContent></Card>
    <p className="text-xs text-slate-500">Download uses reportId + fileId (compound ownership). No filesystem path exposed.</p>
  </div>;
}

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LayoutDashboard, FileText, Smartphone, Upload, AlertTriangle, Files, Settings, Menu, X, ScrollText } from "lucide-react";
import { cn } from "@/lib/utils";
const nav=[{href:"/dashboard",label:"Dashboard",icon:LayoutDashboard},{href:"/reports",label:"Reports",icon:FileText},{href:"/devices",label:"Devices",icon:Smartphone},{href:"/imports",label:"Imports",icon:Upload},{href:"/conflicts",label:"Conflicts",icon:AlertTriangle},{href:"/audit",label:"Audit Trail",icon:ScrollText},{href:"/files",label:"Generated Files",icon:Files},{href:"/settings",label:"Settings",icon:Settings}];
export function AppShell({children}:{children:React.ReactNode}){
  const pathname=usePathname();
  const [open,setOpen]=useState(false);
  const isLogin = pathname === "/login";
  if (isLogin) return (<div className="min-h-screen bg-slate-50"><main className="p-4 lg:p-6">{children}</main></div>);
  return (<div className="min-h-screen bg-slate-50">
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b bg-white px-4 lg:px-6">
      <div className="flex items-center gap-3"><button aria-label="Toggle menu" onClick={()=>setOpen(!open)} className="lg:hidden p-2 rounded-md hover:bg-slate-100">{open?<X size={20}/>:<Menu size={20}/>}</button><span className="font-semibold text-slate-900">R-MARS</span><span className="hidden sm:inline text-xs text-slate-500 border rounded px-2 py-0.5">Regional Maintenance & Automated Reporting</span></div>
      <span data-testid="auth-badge" className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-1">AUTH_ENABLED</span>
    </header>
    <div className="flex">
      <aside className={cn("w-60 shrink-0 border-r bg-white lg:block", open?"block":"hidden")}>
        <nav className="p-3 space-y-1">{nav.map(n=>{const active=pathname===n.href||pathname.startsWith(n.href+"/");const Icon=n.icon;return <Link key={n.href} href={n.href} onClick={()=>setOpen(false)} className={cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm", active?"bg-emerald-50 text-emerald-700 font-medium":"text-slate-700 hover:bg-slate-50")}>{<Icon size={18}/>}{n.label}</Link>})}</nav>
        <div className="p-3 mt-6 border-t text-xs text-slate-500">Region I • Lampung<br/>Raw-only • JD: F2.1 normalized</div>
      </aside>
      <main className="flex-1 min-w-0 p-4 lg:p-6">{children}</main>
    </div>
  </div>);
}

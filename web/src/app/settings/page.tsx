import { Card, CardContent, CardHeader } from "@/components/ui/Card";
export default function SettingsPage(){
  return <div className="space-y-4 max-w-2xl">
    <h1 className="text-xl font-semibold">Settings</h1>
    <Card><CardHeader><h2 className="font-medium">Environment</h2></CardHeader><CardContent className="text-sm space-y-2">
      <div><span className="text-slate-500">API URL:</span> <code className="bg-slate-100 px-1.5 py-0.5 rounded">NEXT_PUBLIC_API_URL</code> — set in <code className="bg-slate-100 px-1 py-0.5 rounded">web/.env.local</code></div>
      <div className="text-xs text-slate-500">Current: {process.env.NEXT_PUBLIC_API_URL || "http://localhost:3100"}</div>
      <div className="text-amber-700 bg-amber-50 border border-amber-200 rounded p-2 text-xs">AUTH_REQUIRED_BEFORE_PRODUCTION — no authentication is implemented yet. Do not expose this instance publicly.</div>
    </CardContent></Card>
    <Card><CardHeader><h2 className="font-medium">About</h2></CardHeader><CardContent className="text-sm text-slate-600">
      R-MARS — Regional Maintenance & Automated Reporting System. Raw-only safe subset (F2.1 normalized). Prisma full domain stays NO-GO until B04–B06/B13b confirmed.
    </CardContent></Card>
  </div>;
}

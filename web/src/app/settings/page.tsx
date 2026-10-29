import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
export default function SettingsPage(){
  return <div className="rp-animate-in max-w-2xl space-y-6">
    <PageHeader title="Settings" description="Environment configuration and system information." />
    <Card><CardHeader><h2 className="font-medium">Environment</h2></CardHeader><CardContent className="space-y-2 text-sm">
      <div><span className="text-slate-500">API URL:</span> <code className="rounded bg-slate-100 px-1.5 py-0.5">NEXT_PUBLIC_API_URL</code> — configured in <code className="rounded bg-slate-100 px-1 py-0.5">web/.env.local</code></div>
      <div className="text-xs text-slate-500">Current: {process.env.NEXT_PUBLIC_API_URL || "http://localhost:3100"}</div>
    </CardContent></Card>
    <Card><CardHeader><h2 className="font-medium">About</h2></CardHeader><CardContent className="text-sm text-slate-600">
      R-MARS — Regional Maintenance &amp; Automated Reporting System. Internal application for authorized personnel.
    </CardContent></Card>
  </div>;
}

"use client";
import { useEffect, useState } from "react";
import { devicesApi } from "@/lib/api/devices";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import type { Device } from "@/lib/api/types";

export default function DevicesPage(){
  const [devices,setDevices]=useState<Device[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState<string|null>(null);
  useEffect(()=>{(async()=>{try{const d=await devicesApi.list();setDevices(d);}catch(e:any){setError(e.message);}finally{setLoading(false);}})();},[]);
  if(loading) return <div className="p-6 text-sm text-slate-500">Loading devices…</div>;
  if(error) return <div role="alert" className="p-6 text-sm text-red-600">Failed to load: {error}</div>;
  if(devices.length===0) return <div className="p-6 text-sm text-slate-500">No devices.</div>;
  return <div className="space-y-4">
    <h1 className="text-xl font-semibold">Devices</h1>
    <p className="text-xs text-slate-500">Subscribe Number is STRING with leading zeros (0000163). Alias shows aliasRaw exact.</p>
    <Card><CardContent className="p-0">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-slate-500"><th className="px-4 py-2">Alias</th><th>Subscribe Number</th><th>Serial Number</th><th>GSM</th><th>IMEI 1</th><th>IMEI 2</th><th>Radio Type</th><th>Location</th></tr></thead>
          <tbody>{devices.map(d=>(
            <tr key={d.id} className="border-t">
              <td className="px-4 py-2">{d.aliasRaw}</td>
              <td className="font-mono">{d.subscribeNumber}</td>
              <td className="font-mono">{d.serialNumber}</td>
              <td className="font-mono">{d.gsmNumber||"-"}</td>
              <td className="font-mono">{d.imei1||"-"}</td>
              <td className="font-mono">{d.imei2||"-"}</td>
              <td>{d.radioType}</td>
              <td>{d.location}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </CardContent></Card>
    <p className="text-xs text-slate-500">Note: 0000175 never appears (gap preserved). SKU vs SKUD raw preserved.</p>
  </div>;
}

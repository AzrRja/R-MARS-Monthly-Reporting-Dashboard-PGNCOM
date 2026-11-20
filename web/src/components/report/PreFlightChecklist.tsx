"use client";

import { CheckCircle2, AlertCircle, Clock, ChevronRight, Sparkles, FileText, CheckCheck } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

interface PreFlightChecklistProps {
  reportId: string;
  snapshotCount: number;
  sections: any;
  hasPermit?: boolean;
  canEdit?: boolean;
  onPullPrevious?: () => void;
  pullingPrevious?: boolean;
}

interface CheckItem {
  id: string;
  title: string;
  status: "complete" | "partial" | "empty";
  detail: string;
  targetId: string;
  required: boolean;
}

export function PreFlightChecklist({
  reportId,
  snapshotCount,
  sections,
  hasPermit = false,
  canEdit = false,
  onPullPrevious,
  pullingPrevious = false,
}: PreFlightChecklistProps) {
  const totalDevs = snapshotCount || 13;

  // 1. Snapshot
  const snapOk = snapshotCount > 0;

  // 2. Seksi 2.1
  const scheds = sections?.schedules ?? [];
  const schedFilled = scheds.filter((s: any) => s.realizedCurrent || s.plannedCurrent).length;
  const s21Status: "complete" | "partial" | "empty" =
    schedFilled >= totalDevs ? "complete" : schedFilled > 0 ? "partial" : "empty";

  // 3. Seksi 2.2
  const durs = sections?.durations ?? [];
  const durFilled = durs.filter((d: any) => d.duration || d.durationSeconds || d.rawDuration).length;
  const s22Status: "complete" | "partial" | "empty" =
    durFilled >= totalDevs ? "complete" : durFilled > 0 ? "partial" : "empty";

  // 4. Seksi 2.3
  const mgmts = sections?.managements ?? [];
  const mgmtFilled = mgmts.filter((m: any) => m.batteryLevelRaw && (m.gsmCurrentRaw || m.wifiCurrentRaw)).length;
  const s23Status: "complete" | "partial" | "empty" =
    mgmtFilled >= totalDevs ? "complete" : mgmtFilled > 0 ? "partial" : "empty";

  // 5. Seksi 2.4
  const insps = sections?.inspections ?? [];
  const inspTarget = totalDevs * 7;
  const inspFilled = insps.filter((i: any) => i.status === "O" || i.status === "N").length;
  const s24Status: "complete" | "partial" | "empty" =
    inspFilled >= inspTarget ? "complete" : inspFilled > 0 ? "partial" : "empty";

  // 6. Seksi 2.5 (Corrective)
  const corr = sections?.corrective ?? [];

  // 7. Seksi 2.6 (Link)
  const hasLink = Boolean(sections?.scheduleLink?.url);

  // 8. Seksi 2.7 (Evidences)
  const evs = sections?.evidences ?? [];
  const evDevIds = new Set(evs.map((e: any) => e.reportDeviceId));
  const s27Status: "complete" | "partial" | "empty" =
    evDevIds.size >= totalDevs && evs.length >= totalDevs ? "complete" : evs.length > 0 ? "partial" : "empty";

  const items: CheckItem[] = [
    {
      id: "snap",
      title: "Snapshot Master",
      status: snapOk ? "complete" : "empty",
      detail: snapOk ? `${snapshotCount} perangkat terkunci` : "Belum di-snapshot",
      targetId: "section-snapshot",
      required: true,
    },
    {
      id: "s21",
      title: "2.1 Jadwal Preventif",
      status: s21Status,
      detail: `${schedFilled}/${totalDevs} perangkat`,
      targetId: "section-2-1",
      required: true,
    },
    {
      id: "s22",
      title: "2.2 Durasi Panggilan",
      status: s22Status,
      detail: `${durFilled}/${totalDevs} perangkat`,
      targetId: "section-2-2",
      required: true,
    },
    {
      id: "s23",
      title: "2.3 Device Management",
      status: s23Status,
      detail: `${mgmtFilled}/${totalDevs} perangkat`,
      targetId: "section-2-3",
      required: true,
    },
    {
      id: "s24",
      title: "2.4 Inspeksi Fisik (O/N)",
      status: s24Status,
      detail: `${inspFilled}/${inspTarget} parameter`,
      targetId: "section-2-4",
      required: true,
    },
    {
      id: "s27",
      title: "2.7 Foto Evidence",
      status: s27Status,
      detail: `${evs.length} foto (${evDevIds.size}/${totalDevs} perangkat)`,
      targetId: "section-2-7",
      required: true,
    },
    {
      id: "permit",
      title: "Surat Izin Masuk",
      status: hasPermit ? "complete" : "partial",
      detail: hasPermit ? "Dokumen terunggah" : "Belum diunggah",
      targetId: "section-permit",
      required: false,
    },
    {
      id: "s26",
      title: "2.6 Link Jadwal",
      status: hasLink ? "complete" : "partial",
      detail: hasLink ? "Tautan SharePoint ada" : "Opsional",
      targetId: "section-2-6",
      required: false,
    },
  ];

  const requiredItems = items.filter((it) => it.required);
  const completedRequired = requiredItems.filter((it) => it.status === "complete").length;
  const pct = Math.round((completedRequired / requiredItems.length) * 100);

  function scrollToSection(targetId: string) {
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <Card className="border-sky-200 bg-gradient-to-br from-white via-sky-50/30 to-sky-50/60 shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Pre-Flight Checklist Laporan
              </h2>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  pct === 100
                    ? "bg-emerald-100 text-emerald-800"
                    : pct >= 60
                    ? "bg-amber-100 text-amber-800"
                    : "bg-rose-100 text-rose-800"
                }`}
              >
                {pct === 100 ? "Siap Generate" : `${pct}% Lengkap`}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Ringkasan kelengkapan data sebelum melakukan validasi dan generate dokumen resmi.
            </p>
          </div>
          {canEdit && onPullPrevious && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pullingPrevious}
              onClick={onPullPrevious}
              className="h-8 text-xs font-medium text-amber-700 hover:text-amber-800 hover:bg-amber-50 border-amber-300 shadow-sm"
              title="Salin pemakaian kuota bulan lalu (P-1) dan rencana pemeliharaan sebelumnya"
            >
              <Sparkles className="mr-1.5 h-3.5 w-3.5 text-amber-500" />
              {pullingPrevious ? "Menyalin data..." : "Tarik Data Bulan Lalu"}
            </Button>
          )}
        </div>

        {/* Progress Bar */}
        <div className="mt-3">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full transition-all duration-500 ${
                pct === 100 ? "bg-emerald-500" : pct >= 60 ? "bg-amber-500" : "bg-sky-500"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
          {items.map((it) => {
            const isDone = it.status === "complete";
            const isPartial = it.status === "partial";
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => scrollToSection(it.targetId)}
                className="group flex flex-col items-start justify-between rounded-lg border border-slate-200/80 bg-white p-2.5 text-left shadow-2xs transition-all hover:border-sky-300 hover:bg-sky-50/50 hover:shadow-xs"
              >
                <div className="flex w-full items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-700 truncate group-hover:text-sky-700">
                    {it.title}
                  </span>
                  {isDone ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : isPartial ? (
                    <Clock className="h-4 w-4 text-amber-500 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-slate-300 shrink-0" />
                  )}
                </div>
                <div className="mt-1.5 flex w-full items-baseline justify-between text-[10px] text-slate-500">
                  <span className="truncate">{it.detail}</span>
                  <ChevronRight className="h-3 w-3 text-slate-300 opacity-0 transition-opacity group-hover:opacity-100 shrink-0" />
                </div>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

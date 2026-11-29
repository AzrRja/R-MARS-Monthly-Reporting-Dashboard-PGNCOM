"use client";

import React, { useEffect, useState, useCallback } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

export type ToastType = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  title?: string;
}

type ToastListener = (t: ToastItem) => void;
const listeners = new Set<ToastListener>();

export const toast = {
  show: (message: string, type: ToastType = "info", title?: string) => {
    const item: ToastItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      message,
      title: title ?? (type === "success" ? "Berhasil Disimpan" : type === "error" ? "Gagal" : "Informasi"),
    };
    listeners.forEach((l) => l(item));
  },
  success: (message: string, title?: string) => toast.show(message, "success", title),
  error: (message: string, title?: string) => toast.show(message, "error", title),
  info: (message: string, title?: string) => toast.show(message, "info", title),
};

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const handler: ToastListener = (newItem) => {
      setToasts((prev) => {
        // Hapus notifikasi dengan pesan yang persis sama untuk mencegah spam menumpuk
        const deduped = prev.filter((t) => t.message !== newItem.message);
        // Batasi maksimal 3 notifikasi aktif sekaligus agar tidak pernah menumpuk ke atas layar
        const sliced = deduped.length >= 3 ? deduped.slice(deduped.length - 2) : deduped;
        return [...sliced, newItem];
      });
      // Auto-dismiss after 3.2s
      setTimeout(() => {
        removeToast(newItem.id);
      }, 3200);
    };

    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, [removeToast]);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-5 right-5 z-50 flex max-w-sm w-full flex-col gap-2.5 pointer-events-none p-4 sm:p-0"
    >
      {toasts.map((t) => {
        const isSuccess = t.type === "success";
        const isError = t.type === "error";

        return (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-xl backdrop-blur-xs transition-all duration-300 animate-in fade-in slide-in-from-bottom-3 ${
              isSuccess
                ? "border-emerald-200 bg-white/95 text-emerald-950 ring-1 ring-emerald-500/10"
                : isError
                ? "border-rose-200 bg-white/95 text-rose-950 ring-1 ring-rose-500/10"
                : "border-sky-200 bg-white/95 text-sky-950 ring-1 ring-sky-500/10"
            }`}
          >
            <div className="shrink-0 mt-0.5">
              {isSuccess && <CheckCircle2 className="h-5 w-5 text-emerald-600" />}
              {isError && <AlertCircle className="h-5 w-5 text-rose-600" />}
              {!isSuccess && !isError && <Info className="h-5 w-5 text-sky-600" />}
            </div>

            <div className="min-w-0 flex-1">
              {t.title && (
                <div
                  className={`text-xs font-semibold ${
                    isSuccess ? "text-emerald-800" : isError ? "text-rose-800" : "text-sky-800"
                  }`}
                >
                  {t.title}
                </div>
              )}
              <div className="mt-0.5 text-xs text-slate-600 font-medium leading-relaxed">
                {t.message}
              </div>
            </div>

            <button
              type="button"
              onClick={() => removeToast(t.id)}
              className="shrink-0 rounded-md p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Tutup notifikasi"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, FileDown, Loader2, TriangleAlert, ExternalLink } from "lucide-react";
import { Button } from "./Button";

/**
 * DocumentPreviewModal — renders a generated report file (PDF preview) before
 * the user downloads it. The preview is fetched as a blob through the API
 * (credentials included), then shown in an embedded <iframe>. A Download PDF
 * action is available directly in the modal.
 */
export function DocumentPreviewModal({
  open,
  title,
  fileName,
  loadPreview,
  onClose,
  onDownload,
}: {
  open: boolean;
  title: string;
  fileName: string;
  loadPreview: () => Promise<Blob>;
  onClose: () => void;
  onDownload: () => void;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = null;
      }
      setPreviewUrl(null);
      setError(null);
      return;
    }

    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const blob = await loadPreview();
        if (cancelled) return;
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        const url = URL.createObjectURL(blob);
        urlRef.current = url;
        setPreviewUrl(url);
      } catch (e: any) {
        if (cancelled) return;
        setError(`Preview failed: ${e.message}`);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      cancelled = true;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, loadPreview, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div
        className="mx-4 flex h-[85vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-slate-900">{title}</h3>
            <p className="truncate text-xs text-slate-500">{fileName}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {previewUrl && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => window.open(previewUrl, "_blank", "noopener")}
                aria-label="Open preview in new tab"
              >
                <ExternalLink size={14} aria-hidden="true" />
                Open
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={onDownload} aria-label={`Download PDF ${fileName}`}>
              <FileDown size={14} aria-hidden="true" />
              Download PDF
            </Button>
            <Button size="sm" variant="ghost" onClick={onClose} aria-label="Close preview">
              <X size={16} aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="relative flex-1 overflow-hidden bg-slate-100">
          {loading && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-white/80 text-slate-500">
              <Loader2 size={24} className="animate-spin" aria-hidden="true" />
              <span className="text-sm">Menyiapkan preview…</span>
            </div>
          )}
          {error && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <TriangleAlert size={24} className="text-red-500" aria-hidden="true" />
              <p className="max-w-sm text-sm text-slate-600">{error}</p>
            </div>
          )}
          {previewUrl && !loading && !error && (
            <iframe
              title={title}
              src={previewUrl}
              className="h-full w-full border-0"
            />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

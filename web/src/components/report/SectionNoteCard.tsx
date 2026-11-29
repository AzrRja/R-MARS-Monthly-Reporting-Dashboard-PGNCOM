"use client";

import React, { useState, useEffect } from "react";
import { MessageSquare, Save, Check, RotateCcw } from "lucide-react";
import { sectionApi } from "@/lib/api/section-data";

interface SectionNoteCardProps {
  reportId: string;
  sectionKey: string;
  title?: string;
  description?: string;
  initialNote?: string;
  canEdit: boolean;
  onSaved?: (note: string) => void;
  placeholder?: string;
}

export function SectionNoteCard({
  reportId,
  sectionKey,
  title,
  description = "Opsional — default kosong. Keterangan ini akan dicetak pada laporan resmi Word/PDF sesuai format template.",
  initialNote = "",
  canEdit,
  onSaved,
  placeholder = "Belum ada catatan (default kosong). Ketik di sini jika ada keterangan tambahan khusus untuk bagian ini...",
}: SectionNoteCardProps) {
  const [note, setNote] = useState(initialNote ?? "");
  const [savedNote, setSavedNote] = useState(initialNote ?? "");
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNote(initialNote ?? "");
    setSavedNote(initialNote ?? "");
  }, [initialNote]);

  const hasChanges = note !== savedNote;

  async function handleSave() {
    if (!canEdit || saving) return;
    setSaving(true);
    setError(null);
    try {
      await sectionApi.saveNote(reportId, sectionKey, note);
      setSavedNote(note);
      setJustSaved(true);
      if (onSaved) onSaved(note);
      setTimeout(() => setJustSaved(false), 2500);
    } catch (err: any) {
      setError(err?.message || "Gagal menyimpan catatan");
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setNote(savedNote);
    setError(null);
  }

  function handleClear() {
    setNote("");
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      handleSave();
    }
  }

  const defaultTitle = `Catatan / Keterangan Tambahan Section ${sectionKey}`;

  return (
    <div className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-3.5 transition-all">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-50 text-blue-600 border border-blue-200/60">
            <MessageSquare className="h-3.5 w-3.5" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
              <span>{title || defaultTitle}</span>
              {savedNote.trim().length > 0 ? (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200/80">
                  Terisi ({savedNote.trim().length} karakter)
                </span>
              ) : (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
                  Default Kosong
                </span>
              )}
            </h4>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {justSaved && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 animate-in fade-in">
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              Tersimpan
            </span>
          )}

          {canEdit && hasChanges && (
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-700 px-2 py-1 rounded hover:bg-slate-200/60 transition"
              title="Kembalikan ke nilai sebelumnya"
            >
              <RotateCcw className="h-3 w-3" />
              Batal
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !hasChanges}
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border shadow-2xs transition-all ${
                hasChanges
                  ? "bg-blue-600 hover:bg-blue-700 text-white border-blue-700 font-semibold cursor-pointer"
                  : "bg-white text-slate-400 border-slate-200 cursor-not-allowed"
              }`}
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Menyimpan..." : "Simpan Catatan"}
            </button>
          )}
        </div>
      </div>

      <p className="text-[11px] text-slate-500 mb-2 leading-relaxed">
        {description}
      </p>

      <div className="relative">
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={!canEdit || saving}
          placeholder={placeholder}
          rows={2}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500/30 transition disabled:bg-slate-100 disabled:text-slate-500 font-normal leading-relaxed"
        />

        {canEdit && note.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute bottom-2.5 right-2 text-[10px] text-slate-400 hover:text-red-500 hover:underline px-1.5 py-0.5"
          >
            Kosongkan
          </button>
        )}
      </div>

      {error && (
        <p className="mt-1.5 text-[11px] text-red-600 font-medium">
          {error}
        </p>
      )}

      {canEdit && hasChanges && (
        <p className="mt-1 text-[10px] text-slate-400">
          Tip: Tekan <kbd className="font-mono bg-slate-200/80 px-1 py-0.5 rounded text-[9px] text-slate-700">Ctrl</kbd> + <kbd className="font-mono bg-slate-200/80 px-1 py-0.5 rounded text-[9px] text-slate-700">Enter</kbd> untuk menyimpan cepat.
        </p>
      )}
    </div>
  );
}

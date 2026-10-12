// Canonical report-time helpers shared by report-data and report-assembly.
//
// T.7 A: the authoritative duration unit is TOTAL SECONDS (integer >= 0).
// HH:MM:SS is a presentation/input format only. Keeping the parse/format
// logic in one place prevents the two services from drifting (they previously
// carried near-identical private copies).

// Hours: any non-negative integer (no arbitrary three-digit cap).
// Minutes and seconds: exactly two digits, 00–59.
const HMS_RE = /^(\d+):([0-5]\d):([0-5]\d)$/;

/** Parse an HH:MM:SS string into total seconds. Returns null for empty/invalid input. */
export function parseHmsSeconds(v: string | null | undefined): number | null {
  if (!v) return null;
  const m = HMS_RE.exec(v);
  if (!m) return null;
  const h = Number(m[1]);
  const mm = Number(m[2]);
  const ss = Number(m[3]);
  if (mm >= 60 || ss >= 60) return null;
  return h * 3600 + mm * 60 + ss;
}

/** Format total seconds as a zero-padded HH:MM:SS string (hours roll past 99 without truncation). */
export function secondsToHms(total: number): string {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(h)}:${p(m)}:${p(s)}`;
}

/**
 * Normalize a raw seconds value (number or numeric string) to an integer >= 0.
 * Returns null for null/empty, and undefined for an invalid (non-whole/negative) value
 * so callers can distinguish "clear" from "reject".
 */
export function normalizeWholeSeconds(v: string | number | null | undefined): number | null | undefined {
  if (v == null || v === '') return null;
  if (typeof v === 'number') {
    if (!Number.isInteger(v) || v < 0) return undefined;
    return v;
  }
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  if (!/^\d+$/.test(t)) return undefined;
  const n = Number(t);
  if (!Number.isSafeInteger(n) || n < 0) return undefined;
  return n;
}

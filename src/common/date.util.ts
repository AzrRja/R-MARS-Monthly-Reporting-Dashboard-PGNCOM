// Canonical date helpers shared by report services.
//
// Reports store dates as ISO YYYY-MM-DD strings in the database and render
// them as DD/MM/YYYY in the UI/DOCX. Both services previously carried their
// own private copy of this conversion; centralizing prevents drift.

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Convert an ISO YYYY-MM-DD string to DD/MM/YYYY.
 * Returns null for null/empty input. (report-data legacy behaviour)
 */
export function isoToDisplay(v: string | null | undefined): string | null {
  if (v == null || v === '') return null;
  const m = ISO_RE.exec(v);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : v;
}

/**
 * Convert an ISO YYYY-MM-DD string to DD/MM/YYYY, falling back to the original
 * value when it is not a recognisable ISO date. Returns null for null/empty.
 * (report-assembly legacy behaviour)
 */
export function isoToDisplayOrRaw(v: string | null | undefined): string | null {
  if (!v) return null;
  const m = ISO_RE.exec(v);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : v;
}

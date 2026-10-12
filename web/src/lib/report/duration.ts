export const HMS_RE = /^(\d+):([0-5]\d):([0-5]\d)$/;
export const SECONDS_RE = /^\d+$/;
export const DURATION_ERROR_MSG = "Enter a valid duration in HH:MM:SS. Hours must be 0 or greater; minutes and seconds must be 00–59.";

export function parseHMS(h: string, m: string, s: string): number {
  const hh = parseInt(h || "0", 10) || 0;
  const mm = parseInt(m || "0", 10) || 0;
  const ss = parseInt(s || "0", 10) || 0;
  return hh * 3600 + mm * 60 + ss;
}

export function formatHMS(total: number): { h: string; m: string; s: string } {
  const hh = Math.floor(total / 3600);
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  return { h: String(hh).padStart(2, '0'), m: String(mm).padStart(2, '0'), s: String(ss).padStart(2, '0') };
}

export function validateDurationDraft(v: { h: string; m: string; s: string }): { valid: boolean; empty: boolean; error?: string } {
  const h = (v.h ?? "").trim();
  const m = (v.m ?? "").trim();
  const s = (v.s ?? "").trim();
  if (h === "" && m === "" && s === "") {
    return { valid: true, empty: true };
  }
  // Incomplete input: any component left blank while another is filled
  if (h === "" || m === "" || s === "") {
    return { valid: false, empty: false, error: DURATION_ERROR_MSG };
  }
  // Hours: non-negative integer >= 0, no arbitrary upper limit (e.g. 100:00:00 is valid)
  if (!/^\d+$/.test(h) || Number(h) < 0) {
    return { valid: false, empty: false, error: DURATION_ERROR_MSG };
  }
  // Minutes: integer 0 through 59
  if (!/^\d{1,2}$/.test(m) || Number(m) < 0 || Number(m) > 59) {
    return { valid: false, empty: false, error: DURATION_ERROR_MSG };
  }
  // Seconds: integer 0 through 59
  if (!/^\d{1,2}$/.test(s) || Number(s) < 0 || Number(s) > 59) {
    return { valid: false, empty: false, error: DURATION_ERROR_MSG };
  }
  return { valid: true, empty: false };
}

// Pure domain-validation predicates for report section data (2.1–2.6).
//
// These rules encode the RAW-ONLY contract (see AGENTS.md §13 and the T.7
// controlled-value decisions): empty/null is always allowed, measures are
// numeric-only, and comparators/quota flags are constrained to known symbols.
// They are deliberately kept free of Prisma/NestJS so they can be unit-tested
// in isolation and reused by DTO/controller layers.

/** ISO calendar date YYYY-MM-DD, or empty/null. */
export function isDateString(v: string | null | undefined): boolean {
  if (v == null || v === '') return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !isNaN(d.getTime());
}

// T.7 §8: numeric MEASURE fields accept digits with optional decimals only.
// Comparators travel in their own SELECT fields, never inside values.
export function isNumericValue(v: string | null | undefined): boolean {
  if (v == null || v === '') return true;
  return /^(\d+(\.\d+)?|\.\d+)$/.test(v.trim());
}

export function isComparator(v: string | null | undefined): boolean {
  if (v == null || v === '') return true;
  return v === '<' || v === '>';
}

export function isQuotaFlag(v: string | null | undefined): boolean {
  if (v == null || v === '') return true;
  return v === '<' || v === '>' || v === 'O' || v === 'N';
}

export function isHttpUrl(v: string | null | undefined): boolean {
  if (v == null || v === '') return true;
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/** 7 preventive-inspection parameters stored as O/N (O=OK, N=NOK). */
export const INSPECTION_PARAMS = ['OS', 'APP', 'CAMERA', 'LCD', 'NETWORK', 'CHARGE', 'MODULATION'] as const;

/** Device-management columns that must be numeric-only when present. */
export const MGMT_NUMERIC_FIELDS = ['batteryLevelRaw', 'wifiCurrentRaw', 'wifiPrevRaw', 'gsmCurrentRaw', 'gsmPrevRaw'] as const;

/** Device-management columns constrained to `<` / `>`. */
export const MGMT_COMPARATOR_FIELDS = ['wifiComparisonRaw', 'gsmComparisonRaw'] as const;

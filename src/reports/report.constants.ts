export const REPORT_TITLE = 'Monthly Report Region 1';

export function formatAreaDisplay(code: string): string {
  const c = (code || '').trim();
  if (!c) return c;
  return c.charAt(0).toUpperCase() + c.slice(1).toLowerCase();
}

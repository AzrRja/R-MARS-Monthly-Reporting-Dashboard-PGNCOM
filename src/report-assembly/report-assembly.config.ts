// Expected device (snapshot) counts per operational area for Region I.
//
// T.7 §13: the expected snapshot size follows the area's own device count.
// Subscribe-number gaps (e.g. 0000175) are never invented to "fill" a count —
// the numbers here are the verified baseline per area, used only by the
// snapshotCount validation check. Areas not listed fall back to the actual
// snapshot size (see report-assembly.service.ts).
//
// Source: verified report fixtures (bahan/ department data). Update only with
// confirmed operational data, never to make a mismatch pass silently.
export const EXPECTED_DEVICES_BY_AREA: Readonly<Record<string, number>> = {
  LAMPUNG: 13,
  MEDAN: 30,
  BATAM: 12,
  DUMAI: 10,
  PALEMBANG: 10,
};

export function expectedDeviceCount(area: string | null | undefined, fallback: number): number {
  const key = String(area || '').toUpperCase();
  return EXPECTED_DEVICES_BY_AREA[key] ?? fallback;
}

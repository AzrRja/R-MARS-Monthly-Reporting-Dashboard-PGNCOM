// Expected device (snapshot) counts per operational area for Region I.
//
// T.7 §13: the expected snapshot size follows the area's own device count.
// Subscribe-number gaps (e.g. 0000175) are never invented to "fill" a count —
// the numbers here are the verified baseline per area, used only by the
// snapshotCount validation check.
//
// Areas not listed use a fallback of 0, which causes the snapshotCount check
// to FAIL with a clear diagnostic rather than silently passing. Add new areas
// only after confirming the operational device count from authoritative source
// data (bahan/ department data or master device import).
//
// Source: verified report fixtures (bahan/ department data) and live DB count
// as of 2026-10-27. Update only with confirmed operational data.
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

export function isKnownArea(area: string | null | undefined): boolean {
  const key = String(area || '').toUpperCase();
  return key in EXPECTED_DEVICES_BY_AREA;
}

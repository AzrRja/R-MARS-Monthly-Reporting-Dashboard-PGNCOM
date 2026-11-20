import { isoToDisplay, isoToDisplayOrRaw } from '../src/common/date.util';

describe('common/date.util — ISO to display date', () => {
  describe('isoToDisplay (report-data legacy: split-based)', () => {
    it('converts ISO YYYY-MM-DD to DD/MM/YYYY', () => {
      expect(isoToDisplay('2026-09-20')).toBe('20/09/2026');
      expect(isoToDisplay('2026-01-05')).toBe('05/01/2026');
    });

    it('returns null for null/empty', () => {
      expect(isoToDisplay(null)).toBeNull();
      expect(isoToDisplay(undefined)).toBeNull();
      expect(isoToDisplay('')).toBeNull();
    });

    it('returns the raw value when not a recognisable ISO date', () => {
      expect(isoToDisplay('not-a-date')).toBe('not-a-date');
    });
  });

  describe('isoToDisplayOrRaw (report-assembly legacy: regex + raw fallback)', () => {
    it('converts ISO YYYY-MM-DD to DD/MM/YYYY', () => {
      expect(isoToDisplayOrRaw('2026-09-20')).toBe('20/09/2026');
    });

    it('returns null for null/empty', () => {
      expect(isoToDisplayOrRaw(null)).toBeNull();
      expect(isoToDisplayOrRaw(undefined)).toBeNull();
      expect(isoToDisplayOrRaw('')).toBeNull();
    });

    it('passes through non-ISO values verbatim', () => {
      expect(isoToDisplayOrRaw('20/09/2026')).toBe('20/09/2026');
      expect(isoToDisplayOrRaw('bad')).toBe('bad');
    });
  });
});

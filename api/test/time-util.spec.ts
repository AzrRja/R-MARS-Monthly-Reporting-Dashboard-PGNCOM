import { parseHmsSeconds, secondsToHms, normalizeWholeSeconds } from '../src/common/time.util';

describe('common/time.util — HH:MM:SS parse/format', () => {
  describe('parseHmsSeconds', () => {
    it('parses valid durations to total seconds', () => {
      expect(parseHmsSeconds('00:00:08')).toBe(8);
      expect(parseHmsSeconds('01:26:00')).toBe(5160);
      expect(parseHmsSeconds('00:00:00')).toBe(0);
      expect(parseHmsSeconds('00:01:30')).toBe(90);
    });

    it('accepts hours with no upper cap (>= 100)', () => {
      expect(parseHmsSeconds('100:00:00')).toBe(360000);
      expect(parseHmsSeconds('999:59:59')).toBe(999 * 3600 + 59 * 60 + 59);
    });

    it('returns null for empty/blank/missing input', () => {
      expect(parseHmsSeconds(null)).toBeNull();
      expect(parseHmsSeconds(undefined)).toBeNull();
      expect(parseHmsSeconds('')).toBeNull();
    });

    it('returns null for malformed input', () => {
      expect(parseHmsSeconds('bad')).toBeNull();
      expect(parseHmsSeconds('1:2:3')).toBeNull();
      expect(parseHmsSeconds('00:60:00')).toBeNull();
      expect(parseHmsSeconds('00:00:60')).toBeNull();
      expect(parseHmsSeconds('-01:00:00')).toBeNull();
    });
  });

  describe('secondsToHms', () => {
    it('formats seconds as zero-padded HH:MM:SS', () => {
      expect(secondsToHms(0)).toBe('00:00:00');
      expect(secondsToHms(8)).toBe('00:00:08');
      expect(secondsToHms(90)).toBe('00:01:30');
      expect(secondsToHms(3615)).toBe('01:00:15');
    });

    it('rolls hours past 99 without truncation', () => {
      expect(secondsToHms(360000)).toBe('100:00:00');
    });

    it('round-trips with parseHmsSeconds', () => {
      for (const s of [0, 8, 90, 3615, 360000]) {
        expect(parseHmsSeconds(secondsToHms(s))).toBe(s);
      }
    });
  });

  describe('normalizeWholeSeconds', () => {
    it('accepts whole non-negative numbers and numeric strings', () => {
      expect(normalizeWholeSeconds(0)).toBe(0);
      expect(normalizeWholeSeconds(480)).toBe(480);
      expect(normalizeWholeSeconds('480')).toBe(480);
      expect(normalizeWholeSeconds(' 480 ')).toBe(480);
    });

    it('returns null for empty/blank (clear semantics)', () => {
      expect(normalizeWholeSeconds(null)).toBeNull();
      expect(normalizeWholeSeconds(undefined)).toBeNull();
      expect(normalizeWholeSeconds('')).toBeNull();
    });

    it('returns undefined for invalid values (reject semantics)', () => {
      expect(normalizeWholeSeconds(-1)).toBeUndefined();
      expect(normalizeWholeSeconds(1.5)).toBeUndefined();
      expect(normalizeWholeSeconds('abc')).toBeUndefined();
      expect(normalizeWholeSeconds('1.5')).toBeUndefined();
      expect(normalizeWholeSeconds('-1')).toBeUndefined();
    });
  });
});

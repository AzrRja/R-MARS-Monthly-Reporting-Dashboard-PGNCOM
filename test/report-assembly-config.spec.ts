import { expectedDeviceCount, isKnownArea } from '../src/report-assembly/report-assembly.config';

/**
 * Mirrors the snapshot count validation logic in report-assembly.service.ts.
 * Extracted here for focused unit testing of the three-state semantics:
 *   VALIDATED   — known area, count matches
 *   MISMATCH    — known area, count differs
 *   UNCONFIGURED — unknown area, validation cannot proceed
 */
function evaluateSnapshotCount(area: string, deviceCount: number): { valid: boolean; status: 'VALIDATED' | 'MISMATCH' | 'UNCONFIGURED'; message: string } {
  const known = isKnownArea(area);
  const expected = known ? expectedDeviceCount(area, 0) : null;
  const valid = known && deviceCount > 0 && deviceCount === expected;
  if (!known) {
    return { valid: false, status: 'UNCONFIGURED', message: `UNCONFIGURED AREA ${area} — add expected count to EXPECTED_DEVICES_BY_AREA before generating reports (found ${deviceCount} devices)` };
  }
  if (valid) {
    return { valid: true, status: 'VALIDATED', message: `report_devices ${area} expected ${expected}: ${deviceCount}` };
  }
  return { valid: false, status: 'MISMATCH', message: `report_devices ${area} expected ${expected}: ${deviceCount}` };
}

describe('Report Assembly Config', () => {
  describe('expectedDeviceCount', () => {
    it('returns configured count for known areas', () => {
      expect(expectedDeviceCount('LAMPUNG', 99)).toBe(13);
      expect(expectedDeviceCount('MEDAN', 99)).toBe(30);
      expect(expectedDeviceCount('BATAM', 99)).toBe(12);
      expect(expectedDeviceCount('DUMAI', 99)).toBe(10);
      expect(expectedDeviceCount('PALEMBANG', 99)).toBe(10);
    });

    it('is case-insensitive', () => {
      expect(expectedDeviceCount('lampung', 99)).toBe(13);
      expect(expectedDeviceCount('Medan', 99)).toBe(30);
    });

    it('returns fallback for unknown areas', () => {
      expect(expectedDeviceCount('JAMBI', 5)).toBe(5);
      expect(expectedDeviceCount('BENGKULU', 7)).toBe(7);
      expect(expectedDeviceCount('NOWHERE', 42)).toBe(42);
    });

    it('JAMBI and BENGKULU are not known areas', () => {
      expect(isKnownArea('JAMBI')).toBe(false);
      expect(isKnownArea('BENGKULU')).toBe(false);
    });

    it('returns fallback for null/empty', () => {
      expect(expectedDeviceCount(null, 10)).toBe(10);
      expect(expectedDeviceCount(undefined, 10)).toBe(10);
      expect(expectedDeviceCount('', 10)).toBe(10);
    });
  });

  describe('isKnownArea', () => {
    it('returns true for all configured areas', () => {
      expect(isKnownArea('LAMPUNG')).toBe(true);
      expect(isKnownArea('MEDAN')).toBe(true);
      expect(isKnownArea('BATAM')).toBe(true);
      expect(isKnownArea('DUMAI')).toBe(true);
      expect(isKnownArea('PALEMBANG')).toBe(true);
    });

    it('returns false for unconfigured areas including removed JAMBI/BENGKULU', () => {
      expect(isKnownArea('JAMBI')).toBe(false);
      expect(isKnownArea('BENGKULU')).toBe(false);
      expect(isKnownArea('NOWHERE')).toBe(false);
    });

    it('is case-insensitive', () => {
      expect(isKnownArea('lampung')).toBe(true);
      expect(isKnownArea('Medan')).toBe(true);
    });

    it('returns false for null/empty', () => {
      expect(isKnownArea(null)).toBe(false);
      expect(isKnownArea('')).toBe(false);
    });
  });

  describe('Snapshot Count Validation Semantics', () => {
    it('VALIDATED: configured area with matching count', () => {
      const result = evaluateSnapshotCount('LAMPUNG', 13);
      expect(result.valid).toBe(true);
      expect(result.status).toBe('VALIDATED');
      expect(result.message).toContain('expected 13: 13');
    });

    it('VALIDATED: all configured areas with correct counts', () => {
      expect(evaluateSnapshotCount('MEDAN', 30).status).toBe('VALIDATED');
      expect(evaluateSnapshotCount('BATAM', 12).status).toBe('VALIDATED');
      expect(evaluateSnapshotCount('DUMAI', 10).status).toBe('VALIDATED');
      expect(evaluateSnapshotCount('PALEMBANG', 10).status).toBe('VALIDATED');
    });

    it('MISMATCH: configured area with too many devices', () => {
      const result = evaluateSnapshotCount('LAMPUNG', 14);
      expect(result.valid).toBe(false);
      expect(result.status).toBe('MISMATCH');
      expect(result.message).toContain('expected 13: 14');
    });

    it('MISMATCH: configured area with too few devices', () => {
      const result = evaluateSnapshotCount('MEDAN', 29);
      expect(result.valid).toBe(false);
      expect(result.status).toBe('MISMATCH');
      expect(result.message).toContain('expected 30: 29');
    });

    it('MISMATCH: configured area with zero devices', () => {
      const result = evaluateSnapshotCount('LAMPUNG', 0);
      expect(result.valid).toBe(false);
      expect(result.status).toBe('MISMATCH');
    });

    it('UNCONFIGURED: removed area JAMBI with zero devices fails validation', () => {
      const result = evaluateSnapshotCount('JAMBI', 0);
      expect(result.valid).toBe(false);
      expect(result.status).toBe('UNCONFIGURED');
      expect(result.message).toContain('UNCONFIGURED AREA');
      expect(result.message).toContain('JAMBI');
    });

    it('UNCONFIGURED: removed area JAMBI with devices still fails validation', () => {
      const result = evaluateSnapshotCount('JAMBI', 5);
      expect(result.valid).toBe(false);
      expect(result.status).toBe('UNCONFIGURED');
      expect(result.message).toContain('UNCONFIGURED AREA');
      expect(result.message).toContain('found 5 devices');
    });

    it('UNCONFIGURED: removed area BENGKULU with zero devices fails validation', () => {
      const result = evaluateSnapshotCount('BENGKULU', 0);
      expect(result.valid).toBe(false);
      expect(result.status).toBe('UNCONFIGURED');
    });

    it('UNCONFIGURED: removed area BENGKULU with devices still fails validation', () => {
      const result = evaluateSnapshotCount('BENGKULU', 3);
      expect(result.valid).toBe(false);
      expect(result.status).toBe('UNCONFIGURED');
      expect(result.message).toContain('found 3 devices');
    });

    it('UNCONFIGURED: completely unknown area fails validation', () => {
      const result = evaluateSnapshotCount('NOWHERE', 10);
      expect(result.valid).toBe(false);
      expect(result.status).toBe('UNCONFIGURED');
    });

    it('unconfigured area never passes even when device count equals itself', () => {
      // This is the exact bug scenario: fallback = devices.length makes N === N pass
      // After fix: unconfigured areas always fail regardless of count
      for (const count of [0, 1, 5, 10, 100]) {
        const result = evaluateSnapshotCount('JAMBI', count);
        expect(result.valid).toBe(false);
        expect(result.status).toBe('UNCONFIGURED');
      }
    });

    it('diagnostic message includes actionable guidance', () => {
      const result = evaluateSnapshotCount('JAMBI', 5);
      expect(result.message).toContain('EXPECTED_DEVICES_BY_AREA');
      expect(result.message).toContain('add expected count');
    });
  });
});

import { locationToAreaCode, areaPrefixes, assertAreaAccess, aliasMatchesAreaPrefix } from '../src/devices/area.guard';
import { ForbiddenException } from '@nestjs/common';

describe('Area Resolution & Authorization', () => {
  // ── locationToAreaCode ────────────────────────────────────────────────
  describe('locationToAreaCode', () => {
    it.each([
      ['Lampung', 'LAMPUNG'],
      ['lampung', 'LAMPUNG'],
      ['LAMPUNG', 'LAMPUNG'],
      ['Medan', 'MEDAN'],
      ['medan', 'MEDAN'],
      ['Batam', 'BATAM'],
      ['Dumai', 'DUMAI'],
      ['Palembang', 'PALEMBANG'],
    ])('resolves "%s" → %s', (input, expected) => {
      expect(locationToAreaCode(input)).toBe(expected);
    });

    it('trims leading whitespace', () => {
      expect(locationToAreaCode('  Lampung')).toBe('LAMPUNG');
    });

    it('trims trailing whitespace', () => {
      expect(locationToAreaCode('Medan  ')).toBe('MEDAN');
    });

    it('trims both sides', () => {
      expect(locationToAreaCode('  Lampung  ')).toBe('LAMPUNG');
    });

    it('returns null for unknown location', () => {
      expect(locationToAreaCode('Jakarta')).toBeNull();
    });

    it('returns null for empty string', () => {
      expect(locationToAreaCode('')).toBeNull();
    });

    it('returns null for whitespace-only input', () => {
      expect(locationToAreaCode('   ')).toBeNull();
    });
  });

  // ── areaPrefixes ──────────────────────────────────────────────────────
  describe('areaPrefixes', () => {
    it.each([
      ['LAMPUNG', ['LAMP_']],
      ['MEDAN', ['MDN_']],
      ['BATAM', ['BTM_']],
      ['DUMAI', ['DUM_']],
      ['PALEMBANG', ['PLM_']],
    ])('returns prefixes for %s', (code, expected) => {
      expect(areaPrefixes(code)).toEqual(expected);
    });

    it('returns empty array for unknown area code', () => {
      expect(areaPrefixes('NOWHERE')).toEqual([]);
    });

    it('returns empty array for lowercase code (case-sensitive lookup)', () => {
      expect(areaPrefixes('lampung')).toEqual([]);
    });

    it('returns empty array for empty string', () => {
      expect(areaPrefixes('')).toEqual([]);
    });
  });

  // ── aliasMatchesAreaPrefix ────────────────────────────────────────────
  describe('aliasMatchesAreaPrefix', () => {
    it('matches standard uppercase alias', () => {
      expect(aliasMatchesAreaPrefix('(REG 1) LAMP_OMM', ['LAMP_'])).toBe(true);
    });

    it('matches lowercase alias (case-insensitive)', () => {
      expect(aliasMatchesAreaPrefix('(reg 1) lamp_omm', ['LAMP_'])).toBe(true);
    });

    it('matches mixed-case alias', () => {
      expect(aliasMatchesAreaPrefix('(Reg 1) Lamp_Omm', ['LAMP_'])).toBe(true);
    });

    it('does not match unrelated alias', () => {
      expect(aliasMatchesAreaPrefix('(REG 1) MDN_OMM', ['LAMP_'])).toBe(false);
    });

    it('returns null for removed area JAMBI', () => {
      expect(locationToAreaCode('Jambi')).toBeNull();
    });

    it('returns null for removed area BENGKULU', () => {
      expect(locationToAreaCode('Bengkulu')).toBeNull();
    });

    it('returns empty prefixes for removed area JAMBI', () => {
      expect(areaPrefixes('JAMBI')).toEqual([]);
    });

    it('returns empty prefixes for removed area BENGKULU', () => {
      expect(areaPrefixes('BENGKULU')).toEqual([]);
    });

    it('returns false for empty alias', () => {
      expect(aliasMatchesAreaPrefix('', ['LAMP_'])).toBe(false);
    });

    it('returns false for empty prefixes', () => {
      expect(aliasMatchesAreaPrefix('(REG 1) LAMP_OMM', [])).toBe(false);
    });

    it('handles null/undefined alias gracefully', () => {
      expect(aliasMatchesAreaPrefix(null as any, ['LAMP_'])).toBe(false);
      expect(aliasMatchesAreaPrefix(undefined as any, ['LAMP_'])).toBe(false);
    });
  });

  // ── assertAreaAccess ──────────────────────────────────────────────────
  describe('assertAreaAccess', () => {
    it('allows ADMIN regardless of area', () => {
      expect(() => assertAreaAccess({ role: 'ADMIN' }, 'Lampung')).not.toThrow();
      expect(() => assertAreaAccess({ role: 'ADMIN' }, 'Unknown')).not.toThrow();
    });

    it('allows PIC with matching area', () => {
      const user = { role: 'PIC', allowedAreas: ['LAMPUNG'] };
      expect(() => assertAreaAccess(user, 'Lampung')).not.toThrow();
    });

    it('blocks PIC without matching area', () => {
      const user = { role: 'PIC', allowedAreas: ['LAMPUNG'] };
      expect(() => assertAreaAccess(user, 'Medan')).toThrow(ForbiddenException);
    });

    it('blocks PIC with empty allowedAreas', () => {
      const user = { role: 'PIC', allowedAreas: [] };
      expect(() => assertAreaAccess(user, 'Lampung')).toThrow(ForbiddenException);
    });

    it('blocks PIC with undefined allowedAreas', () => {
      const user = { role: 'PIC' };
      expect(() => assertAreaAccess(user, 'Lampung')).toThrow(ForbiddenException);
    });

    it('blocks PIC for unknown location', () => {
      const user = { role: 'PIC', allowedAreas: ['LAMPUNG'] };
      expect(() => assertAreaAccess(user, 'Jakarta')).toThrow(ForbiddenException);
    });

    it('allows PIC with multiple areas', () => {
      const user = { role: 'PIC', allowedAreas: ['LAMPUNG', 'MEDAN'] };
      expect(() => assertAreaAccess(user, 'Medan')).not.toThrow();
      expect(() => assertAreaAccess(user, 'Lampung')).not.toThrow();
    });

    it('includes AREA_ACCESS_DENIED code in error', () => {
      const user = { role: 'PIC', allowedAreas: ['LAMPUNG'] };
      try {
        assertAreaAccess(user, 'Medan');
        fail('should have thrown');
      } catch (e: any) {
        expect(e).toBeInstanceOf(ForbiddenException);
        expect(e.response?.code || e.message).toContain('AREA_ACCESS_DENIED');
      }
    });

    it('handles whitespace in location (trimmed before lookup)', () => {
      const user = { role: 'PIC', allowedAreas: ['LAMPUNG'] };
      expect(() => assertAreaAccess(user, '  Lampung  ')).not.toThrow();
    });

    it('blocks PIC for removed area JAMBI', () => {
      const jambiUser = { role: 'PIC', allowedAreas: ['JAMBI'] };
      expect(() => assertAreaAccess(jambiUser, 'Jambi')).toThrow(ForbiddenException);
    });

    it('blocks PIC for removed area BENGKULU', () => {
      const bklUser = { role: 'PIC', allowedAreas: ['BENGKULU'] };
      expect(() => assertAreaAccess(bklUser, 'Bengkulu')).toThrow(ForbiddenException);
    });

    it('VIEWER is blocked same as PIC (no special bypass)', () => {
      const viewer = { role: 'VIEWER', allowedAreas: ['LAMPUNG'] };
      expect(() => assertAreaAccess(viewer, 'Lampung')).not.toThrow();
      expect(() => assertAreaAccess(viewer, 'Medan')).toThrow(ForbiddenException);
    });
  });
});

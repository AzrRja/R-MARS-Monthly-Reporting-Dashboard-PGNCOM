import {
  isDateString,
  isNumericValue,
  isComparator,
  isQuotaFlag,
  isHttpUrl,
  INSPECTION_PARAMS,
  MGMT_NUMERIC_FIELDS,
  MGMT_COMPARATOR_FIELDS,
} from '../src/report-data/section-validation';

describe('report-data/section-validation — pure predicates', () => {
  describe('isDateString', () => {
    it('accepts empty/null and valid ISO dates', () => {
      expect(isDateString(null)).toBe(true);
      expect(isDateString(undefined)).toBe(true);
      expect(isDateString('')).toBe(true);
      expect(isDateString('2026-09-20')).toBe(true);
    });
    it('rejects malformed dates', () => {
      expect(isDateString('20/09/2026')).toBe(false);
      expect(isDateString('2026-13-01')).toBe(false);
      expect(isDateString('not-a-date')).toBe(false);
    });
  });

  describe('isNumericValue', () => {
    it('accepts empty and numeric (digits, optional decimals)', () => {
      expect(isNumericValue(null)).toBe(true);
      expect(isNumericValue('')).toBe(true);
      expect(isNumericValue('85')).toBe(true);
      expect(isNumericValue('37.85')).toBe(true);
      expect(isNumericValue('.5')).toBe(true);
      expect(isNumericValue(' 664 ')).toBe(true);
    });
    it('rejects text, comparators, and mixed content', () => {
      expect(isNumericValue('>')).toBe(false);
      expect(isNumericValue('abc')).toBe(false);
      expect(isNumericValue('664MB')).toBe(false);
    });
  });

  describe('isComparator', () => {
    it('accepts empty, <, >', () => {
      expect(isComparator(null)).toBe(true);
      expect(isComparator('')).toBe(true);
      expect(isComparator('<')).toBe(true);
      expect(isComparator('>')).toBe(true);
    });
    it('rejects other values', () => {
      expect(isComparator('=')).toBe(false);
      expect(isComparator('O')).toBe(false);
    });
  });

  describe('isQuotaFlag', () => {
    it('accepts empty and the four controlled symbols', () => {
      for (const v of [null, '', '<', '>', 'O', 'N']) expect(isQuotaFlag(v)).toBe(true);
    });
    it('rejects free text', () => {
      expect(isQuotaFlag('OK')).toBe(false);
      expect(isQuotaFlag('80%')).toBe(false);
    });
  });

  describe('isHttpUrl', () => {
    it('accepts empty and http(s) URLs', () => {
      expect(isHttpUrl(null)).toBe(true);
      expect(isHttpUrl('')).toBe(true);
      expect(isHttpUrl('https://sharepoint.example.com/x')).toBe(true);
      expect(isHttpUrl('http://intranet/path')).toBe(true);
    });
    it('rejects non-http(s) and malformed URLs', () => {
      expect(isHttpUrl('ftp://host/file')).toBe(false);
      expect(isHttpUrl('not a url')).toBe(false);
    });
  });

  describe('field constants', () => {
    it('exposes 7 inspection params', () => {
      expect(INSPECTION_PARAMS).toHaveLength(7);
      expect(INSPECTION_PARAMS).toContain('MODULATION');
    });
    it('exposes 5 numeric and 2 comparator management fields', () => {
      expect(MGMT_NUMERIC_FIELDS).toHaveLength(5);
      expect(MGMT_COMPARATOR_FIELDS).toHaveLength(2);
    });
  });
});

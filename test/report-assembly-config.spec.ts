import { EXPECTED_DEVICES_BY_AREA, expectedDeviceCount } from '../src/report-assembly/report-assembly.config';

describe('report-assembly.config — expected device counts', () => {
  it('returns the verified baseline count per known area', () => {
    expect(expectedDeviceCount('LAMPUNG', 0)).toBe(13);
    expect(expectedDeviceCount('MEDAN', 0)).toBe(30);
    expect(expectedDeviceCount('BATAM', 0)).toBe(12);
    expect(expectedDeviceCount('DUMAI', 0)).toBe(10);
    expect(expectedDeviceCount('PALEMBANG', 0)).toBe(10);
  });

  it('is case-insensitive', () => {
    expect(expectedDeviceCount('lampung', 0)).toBe(13);
    expect(expectedDeviceCount('Medan', 0)).toBe(30);
  });

  it('falls back to the provided count for unknown/empty areas', () => {
    expect(expectedDeviceCount('UNKNOWN', 7)).toBe(7);
    expect(expectedDeviceCount(null, 5)).toBe(5);
    expect(expectedDeviceCount(undefined, 5)).toBe(5);
    expect(expectedDeviceCount('', 5)).toBe(5);
  });

  it('exposes the expected-count map for LAMPUNG', () => {
    expect(EXPECTED_DEVICES_BY_AREA.LAMPUNG).toBe(13);
  });
});

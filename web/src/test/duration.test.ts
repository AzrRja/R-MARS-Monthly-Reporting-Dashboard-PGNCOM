import { describe, it, expect } from "vitest";
import {
  HMS_RE,
  SECONDS_RE,
  DURATION_ERROR_MSG,
  parseHMS,
  formatHMS,
  validateDurationDraft,
} from "@/lib/report/duration";

describe("duration helpers — regexes", () => {
  it("HMS_RE accepts HH:MM:SS with 00–59 minutes/seconds only", () => {
    expect(HMS_RE.test("00:00:00")).toBe(true);
    expect(HMS_RE.test("100:00:00")).toBe(true);
    expect(HMS_RE.test("01:08:00")).toBe(true);
    expect(HMS_RE.test("1:8:0")).toBe(false);
    expect(HMS_RE.test("00:60:00")).toBe(false);
    expect(HMS_RE.test("00:00:60")).toBe(false);
    expect(HMS_RE.test("abc")).toBe(false);
    expect(HMS_RE.test("")).toBe(false);
  });

  it("SECONDS_RE accepts non-negative integer strings only", () => {
    expect(SECONDS_RE.test("0")).toBe(true);
    expect(SECONDS_RE.test("3600")).toBe(true);
    expect(SECONDS_RE.test("-1")).toBe(false);
    expect(SECONDS_RE.test("1.5")).toBe(false);
    expect(SECONDS_RE.test("abc")).toBe(false);
    expect(SECONDS_RE.test("")).toBe(false);
  });
});

describe("parseHMS", () => {
  it("parses HH/MM/SS into total seconds", () => {
    expect(parseHMS("0", "8", "0")).toBe(480);
    expect(parseHMS("1", "0", "0")).toBe(3600);
    expect(parseHMS("100", "00", "00")).toBe(360000);
    expect(parseHMS("1", "2", "3")).toBe(3723);
  });

  it("treats blank/invalid components as 0 (parseInt fallback semantics)", () => {
    expect(parseHMS("", "", "")).toBe(0);
    expect(parseHMS("", "5", "")).toBe(300);
    expect(parseHMS("abc", "", "")).toBe(0);
  });
});

describe("formatHMS", () => {
  it("formats totals into zero-padded H/M/S parts", () => {
    expect(formatHMS(0)).toEqual({ h: "00", m: "00", s: "00" });
    expect(formatHMS(480)).toEqual({ h: "00", m: "08", s: "00" });
    expect(formatHMS(3600)).toEqual({ h: "01", m: "00", s: "00" });
    expect(formatHMS(360000)).toEqual({ h: "100", m: "00", s: "00" });
    expect(formatHMS(3723)).toEqual({ h: "01", m: "02", s: "03" });
  });

  it("does not cap hours (>=100 preserved)", () => {
    const big = 123 * 3600 + 45 * 60 + 6;
    expect(formatHMS(big)).toEqual({ h: "123", m: "45", s: "06" });
  });

  it("parse/format round trip for aligned values", () => {
    for (const secs of [0, 59, 60, 480, 3599, 3600, 360000, 123 * 3600 + 45 * 60 + 6]) {
      const { h, m, s } = formatHMS(secs);
      expect(parseHMS(h, m, s)).toBe(secs);
    }
  });
});

describe("validateDurationDraft", () => {
  it("empty (all blank) is valid and flagged empty", () => {
    expect(validateDurationDraft({ h: "", m: "", s: "" })).toEqual({ valid: true, empty: true });
  });

  it("treats whitespace-only components as blank", () => {
    expect(validateDurationDraft({ h: "  ", m: " ", s: "" })).toEqual({ valid: true, empty: true });
  });

  it("valid HH:MM:SS is accepted", () => {
    expect(validateDurationDraft({ h: "1", m: "08", s: "00" })).toEqual({ valid: true, empty: false });
    expect(validateDurationDraft({ h: "00", m: "00", s: "00" })).toEqual({ valid: true, empty: false });
  });

  it("hours greater than 99 are accepted", () => {
    expect(validateDurationDraft({ h: "100", m: "00", s: "00" })).toEqual({ valid: true, empty: false });
    expect(validateDurationDraft({ h: "999", m: "59", s: "59" })).toEqual({ valid: true, empty: false });
  });

  it("minutes/seconds at 59 valid; at 60 invalid", () => {
    expect(validateDurationDraft({ h: "0", m: "59", s: "59" }).valid).toBe(true);
    expect(validateDurationDraft({ h: "0", m: "60", s: "00" })).toEqual({
      valid: false, empty: false, error: DURATION_ERROR_MSG,
    });
    expect(validateDurationDraft({ h: "0", m: "00", s: "60" })).toEqual({
      valid: false, empty: false, error: DURATION_ERROR_MSG,
    });
  });

  it("partial input (one component blank) is invalid", () => {
    expect(validateDurationDraft({ h: "", m: "08", s: "00" }).valid).toBe(false);
    expect(validateDurationDraft({ h: "1", m: "", s: "00" }).valid).toBe(false);
    expect(validateDurationDraft({ h: "1", m: "00", s: "" }).valid).toBe(false);
    for (const v of [{ h: "", m: "08", s: "00" }, { h: "1", m: "", s: "00" }, { h: "1", m: "00", s: "" }]) {
      expect(validateDurationDraft(v)).toEqual({ valid: false, empty: false, error: DURATION_ERROR_MSG });
    }
  });

  it("negative, non-numeric, or malformed components are invalid", () => {
    const bad = [
      { h: "-1", m: "00", s: "00" },
      { h: "abc", m: "00", s: "00" },
      { h: "1", m: "-1", s: "00" },
      { h: "1", m: "0x", s: "00" },
      { h: "1", m: "00", s: "-1" },
      { h: "1", m: "00", s: "3x" },
      { h: "1.5", m: "00", s: "00" },
      { h: "1", m: "000", s: "00" },
      { h: "1", m: "00", s: "000" },
    ];
    for (const v of bad) {
      expect(validateDurationDraft(v)).toEqual({ valid: false, empty: false, error: DURATION_ERROR_MSG });
    }
  });

  it("error message matches the UI-contract string", () => {
    expect(DURATION_ERROR_MSG).toBe(
      "Enter a valid duration in HH:MM:SS. Hours must be 0 or greater; minutes and seconds must be 00–59.",
    );
  });
});

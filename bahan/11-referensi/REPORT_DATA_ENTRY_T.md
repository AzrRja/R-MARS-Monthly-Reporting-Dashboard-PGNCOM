# REPORT_DATA_ENTRY_T — Manual Section 2 Entry (PLAN T)

Date: 2026-10-06

## Design

`DEVICE MASTER → REPORT SNAPSHOT → MANUAL REPORT DATA ENTRY → ASSEMBLY → DOCX`.
Device Master supplies identity only (alias/location/radio/SN/subscribe/GSM/IMEI);
all Section 2 operational values are user-entered per report, stored in 7
report-scoped tables keyed to `ReportDevice` (never `Device`), saved per-section,
audited as `REPORT_SECTION_UPDATED` (+ evidence actions).

## Per-Section Behavior

- **2.1** (`PATCH /reports/:id/sections/2.1/:reportDeviceId`): date pickers for
  planned/realized/plannedNext (YYYY-MM-DD in, DD/MM/YYYY out), multiline
  description with line breaks preserved (`<w:br/>`, template run cloned). Empty
  allowed everywhere; no auto dates, no "Sesuai Jadwal" default. "Jawal" kept.
- **2.2** (`PATCH .../2.2/...`): HH:MM:SS duration input, validated regex.
  Total = deterministic sum (blank = 0 in total, blank stays blank in row).
  Single authoritative total injected into the Total row; legacy `02:45:54`
  form field is NOT a source of truth. Spec §4's `01:41:54` vs fixture sum
  `02:45:36`: the verified arithmetic (9936s) is authoritative — documented in
  test, total never hardcoded.
- **2.3** (`PATCH .../2.3/...`): raw STRING columns incl. `-`, `>`, `<`,
  `664/741`, P-1, decimals. Optional normalized value never invented; date
  picker for Last Checked; 64-char cap per field.
- **2.4** (`PATCH .../2.4/...`): 7 params × O/N radio-style, mutually exclusive
  (click again = unset). Default BLANK, never auto-O. Stored `O`/`N`, rendered
  via existing `setSdtCheckbox` mechanism.
- **2.5** (`POST/DELETE .../2.5`): optional rows (date picker, report-scoped
  device select, textarea anomaly/solution, raw status). No auto-creation from N.
- **2.6** (`PATCH .../2.6`): user URL, http/https only (`javascript:`/`data:`/
  `file:` rejected), empty allowed (template kept). No hardcoded SharePoint URL.
- **2.7** (`POST .../2.7/:reportDeviceId/evidence` + `DELETE .../evidence/:id`
  + `GET /reports/:id/evidence/:evidenceId/file`): BATTERY/WLAN/GSM upload,
  PNG/JPEG only, magic-byte verified, 5MB cap, server-side key, report+device
  scoped; preview + delete; missing = empty cell.

## RBAC / Security

Writes ADMIN/PIC; reads all roles. Throttled (60/min sections, 30/min
resolution + evidence). Global whitelist validation. Audit actor from server
context only. Evidence served scoped (`reportId+evidenceId`), correct MIME.

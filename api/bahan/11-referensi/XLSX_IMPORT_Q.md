# XLSX_IMPORT_Q — XLSX Device Import (PLAN Q §6–§16)

Date: 2026-10-05 | Library: `exceljs` (single server-side dependency).

## Source

`bahan/03-master-device/Database_Perangkat_Radio_POC_PGN.xlsx` — sheets
`Rekapitulasi Perangkat` (device data, rows 5 header + 75 data) and
`Grouping & Channel Radio` (out of scope, untouched).

## Parsing (§7–§8)

`src/imports/device-xlsx.ts`: ZIP-magic check → `ExcelJS.Workbook.xlsx.load` →
required worksheet `Rekapitulasi Perangkat` (else explicit `SCHEMA_INVALID`
naming found sheets; never a random sheet) → header-row scan for
`Subscribe Number` + `Alias` → data rows after it, blank rows skipped.
Cell values coerced to strings only (text preserved, e.g. `0000101` stays
string via `@` number format; rich text/formula results flattened).

## Contract (§9–§11)

Parsed rows map into the SAME `DeviceRowRaw` shape and the SAME validators as
CSV (`validateDeviceRowCells`, `validateDeviceSchema`, `analyzeDeviceRecords`).
Only transport-level handling (whitespace/line-ending/empty-cell, as CSV does).
No semantic normalization: no Jawal/Compiring/SKU/0000175/P-1/B04/B05/B06/B13b
reinterpretation. `DEVICES_XLSX` source type recorded; existing `DEVICES_CSV`
records untouched.

## Pipeline (§12–§16)

Same preview architecture (`POST /imports/devices/preview`, format detected
from filename, response adds `sourceFormat`/`sourceType`), same idempotency
(SHA256 of exact bytes; repackaged-identical-content is a new hash — documented),
same conflict detection/resolution/audit/snapshot-isolation guarantees.
Grouping sheet is NOT imported.

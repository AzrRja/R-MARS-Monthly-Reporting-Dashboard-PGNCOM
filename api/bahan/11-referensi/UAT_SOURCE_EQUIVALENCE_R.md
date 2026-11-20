# UAT_SOURCE_EQUIVALENCE_R — CSV/XLSX Contract Equivalence (PLAN R §10, Scenario D)

Date: 2026-10-06 | Live preview + unit comparison.

## Result: MATCH (all 8 canonical fields)

Both formats parse into the SAME `DeviceRowRaw` shape and the SAME validators
(`validateDeviceRowCells`, `validateDeviceSchema`, `analyzeDeviceRecords`):

| Field | CSV | XLSX | Verdict |
|---|---|---|---|
| aliasRaw | exact string | exact string | MATCH |
| serialNumberRaw | STRING | STRING | MATCH |
| subscribeNumberRaw | `0000101`… STRING | `0000101`… STRING (text format preserved) | MATCH |
| gsmNumberRaw | STRING / empty→NULL | STRING / empty→NULL | MATCH |
| imei1Raw / imei2Raw | 15-digit / empty→NULL | 15-digit / empty→NULL | MATCH |
| locationRaw | exact | exact | MATCH |
| radioTypeRaw | exact | exact | MATCH |

Row counts: CSV 75, XLSX 75. `0000175` absent in both. Header difference is
transport-only: CSV has leading `No.` data column (tolerated as unexpected),
XLSX has 4 title rows before the header (auto-detected). No SCHEMA_DIFFERENCE,
no AMBIGUITY, no silent reconciliation.

Live: `C-xlsx-format` confirms `XLSX/DEVICES_XLSX`; import commits via the
identical `$transaction` pipeline (`DEVICES_XLSX` source type only difference).

# IMPORT_CSV_CONTRACT_O — R-MARS (PLAN O §1, §9, §10)

Date: 2026-10-05 | Source file: `bahan/03-master-device/Rekapitulasi_Perangkat_Radio_POC.csv`

## Observed Source Contract (inspected, not assumed)

| Property | Value |
|---|---|
| Bytes | 7535 |
| BOM | none (`4e6f2e` = "No.") |
| Line endings | CRLF |
| Delimiter | `,` |
| Quoting | none in current file; parser supports quoted commas/fields |
| Header | `No.,Lokasi,Alias,Tipe Radio POC,Serial Number (SN),Subscribe Number,GSM Number,IMEI 1,IMEI 2` |
| Data rows | 75 (total lines 76) |
| `No.` column | line serial, NOT imported (extra/ignored column, reported as unexpected but tolerated) |
| Trailing empty IMEI | rows 71–75 have empty IMEI 1/2 (valid raw, stored NULL) |
| `0000175` | absent (never fabricated) |
| `0000163` | present, STRING with leading zeros |

## Required Columns (schema gate)

`Lokasi, Alias, Tipe Radio POC, Serial Number (SN), Subscribe Number, GSM Number, IMEI 1, IMEI 2`.
Missing or duplicated columns → `SCHEMA_INVALID`. Extra columns (e.g. `No.`) are
reported as `unexpectedColumns` but do not fail the schema.

## Row Mapping (raw-only, §10)

| Source | Stored field | Rule |
|---|---|---|
| `Alias` | `aliasRaw` exact, `aliasNormalized` collapsed-whitespace view | never overwrite raw |
| `Serial Number (SN)` | `serialNumber` STRING | `^[0-9A-Z-]+$`, required |
| `Subscribe Number` | `subscribeNumber` STRING | `^\d{7}$`, required, leading zeros kept |
| `GSM Number` | `gsmNumber` | `08…` or `-`/empty → NULL (documented) |
| `IMEI 1/2` | `imei1/imei2` | 15 digits or `-`/empty → NULL (documented) |
| `Lokasi` | `location` | required |
| `Tipe Radio POC` | `radioType` | required |

`-` is valid raw data, never a schema error. B04/B05/B06/B13b, SKU/SKUD, P-1,
`0000175` gap stay raw/TBD — recorded as `DOMAIN_AMBIGUITY` notes, never corrected.

## Parser Behavior (csv-parse/sync)

BOM stripped, CRLF/LF normalized by parser, quoted commas preserved, empty
fields kept as `""`, ragged rows throw `PARSE_FAILED`. Row count derived from
actual input, never hardcoded.

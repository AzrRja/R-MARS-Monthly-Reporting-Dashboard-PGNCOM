# CONFLICT_LOG — R-MARS
**READ-ONLY FORENSIC ANALYSIS — SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-02 14:15

## 1. Alias Comparison (XLSX vs CSV vs DOCX T0/T1)
XLSX `Rekapitulasi Perangkat` aliases: 75 (rows 6–80)
CSV `Rekapitulasi_Perangkat_Radio_POC.csv` aliases: 75
DOCX T0 aliases: 75
XLSX grouping aliases: 75
CSV grouping aliases: 76
DOCX T1 aliases: 76

XLSX vs CSV device alias exact match: True
  Only in XLSX: []
  Only in CSV: []
DOCX T0 vs CSV match: False
  Only DOCX: ['(REG 1(REG 1) MDN_SPV_OMM', '(REG 1)  MDN_SECURITY_BELAWAN-1', '(REG 1)  MDN_SECURITY_BONJOL', '(REG 1)  MDN_SECURITY_GLUGUR', '(REG 1)  MDN_SECURITY_PSR9-1', '(REG 1)  MDN_SECURITY_PYPSR-2', '(REG 1) (REG 1) MDN_ TPG', '(REG 1) BTM_ OMM', '(REG 1) MDN_ KOORD_JARINGAN', '(REG 1) MDN_ SECURITY_PSR9-2']
  Only CSV: ['(REG 1) BTM_OMM', '(REG 1) MDN_KOORD_JARINGAN', '(REG 1) MDN_SECURITY_BELAWAN-2', '(REG 1) MDN_SECURITY_BONJOL', '(REG 1) MDN_SECURITY_GLUGUR', '(REG 1) MDN_SECURITY_PSR9-1', '(REG 1) MDN_SECURITY_PSR9-2', '(REG 1) MDN_SECURITY_PYPSR-2', '(REG 1) MDN_SPV_OMM', '(REG 1) MDN_TPG']

## 2. Alias Spacing / Underscore / Hyphen Conflicts
| # | Variant A | Variant B | Source A | Source B | Impact |
|---|---|---|---|---|---|
| 1 | `(REG 1)  MDN_SECURITY_GLUGUR` (double space) | `(REG 1) MDN_SECURITY_GLUGUR` | DOCX T1 R15 | CSV | Duplicate detection — normalize before match |
| 2 | `(REG 1) MDN_ KOORD_JARINGAN` (space after `_`) | `(REG 1) MDN_KOORD_JARINGAN` | DOCX T0 R11 | CSV | Typo |
| 3 | `(REG 1) MDN_OMM2` vs `(REG 1) MDN_OMM2` / `(REG 1) MDN OMM2` | — | XLSX vs grouping | Inconsistent spacing |
| 4 | `(REG 1) MDN_OP_PAYAPASIR-1` vs `(REG 1) MDN_OP_PAYAPASIR-1` | `-` vs `_` | CSV vs XLSX header alias | `Rekapitulasi Perangkat` uses `_` but grouping may use `-` |
| 5 | `MDN_OP_PASAR9-1` vs `MDN OP PASAR9-1` (space vs underscore) | — | DOCX T0 | Header inconsistency |
| 6 | `Subscribe Number` `0000101`…`0000119` → IMEI missing for VM580D rows | `0000116`–`0000119` blank IMEI | CSV vs DOCX | Classification: non-PNC devices have no IMEI — expected |
| 7 | `LAMP_SEC_SKUD-1` count vs `LAMP_SEC_SKUD-2` missing in master? | CSV has 0000174, but 0000175 missing, next 0000176 | CSV/XLSX | Gap suggests deleted device — do not auto-fill |

**Rule:** Preserve exact alias string; normalize only for comparison (trim + single-space) but store original. Flag `CONFLICT_NEEDS_CONFIRMATION` — do not silently pick variant.

## 3. Identifier Preservation
- Subscribe numbers MUST remain string with leading zeros (`0000163` not 163).
- GSM `081181279269` must remain string, not integer (float corruption risk).
- IMEI `864793069120363` 15-digit string.
- SN `23N07A0001` string.
- All sources preserve these as strings — XLSX cells formatted as text? Check openpyxl value type.

## 4. T0 Header Ambiguities
- `Tipe Radio` vs `Tipe Radio POC` (DOCX splits? header `Tipe Radio` exact).
- `Subscribe | Number` split across lines — logical single field `subscribe_number`.
- `GSM | Number` same.
- Row duplication: preview truncated at 26 but total 76 ⇒ full table mirrors CSV 75 + header.

## 5. Unresolved — Needs Confirmation
- Is double-space alias intentional? TBD.
- Is `MDN_ KOORD` typo or valid alias? TBD.
- Is missing `0000175` (LAMP_SEC_SKUD-2?) intentional gap? CSV jump 0000174→0000176, DOCX T4/T5 has 13 Lampung devices (no SKUD-2). XLSX also 76 rows ⇒ confirm if device retired.
- Grouping `Lokal Offtake SKU` truncated (should be `SKU` vs `SKUD`?) Inconsistency between grouping CSV `Lokal Offtake SKU` and alias `LAMP_OFFTAKE_SKUD`.

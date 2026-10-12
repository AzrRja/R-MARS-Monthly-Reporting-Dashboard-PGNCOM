# PRISMA_GO_GATE — R-MARS (PLAN F.2)

**STRICT VALIDATION — SOURCE FILES WERE NOT MODIFIED — NO CODE — NO Prisma YET**

Generated: 2026-10-02 | Phase: PLAN F.2 Prisma Go/No-Go Gate
Input: `PIC_SIGNOFF_QUESTIONNAIRE.md` (assistant-filled, 7× A/REFERENCE/O/N/REPRODUCE → provisional CONFIRM, 6× DEFER → TBD) validated as **Conditional Pass** (`F2_DECISION_GATE_REPORT.md` — formal Status ticks missing, provisional only). Applied via `FINAL_DATA_DICTIONARY.md`, `FINAL_DOMAIN_CONTRACT.md`, `FINAL_BLOCKER_STATUS.md`.

Sources unchanged 10/1 04:24: `MONTHLY REPORT…September.docx` 6,763,476 (`document.xml` 3,391,904, 8 tables), `Database_Perangkat_Radio_POC_PGN.xlsx` 2 sheets, CSV 75/76, PDFs 7pp+1pp. Prior: `FORENSIC_REPORT §6` (grids `536/3365/…`, `BFBFBF w=115`, `gridSpan [1,1,4,8,2]`), `FIELD_MAPPING 2.1-2.4`, `CONFLICT_LOG`, `CHECKBOX_SPEC` (`w:checkBox 0`), `CALCULATION_RULES` (all TBD), `BLOCKER_REGISTER` (B01–B13).

> Priority: `SOURCE ASLI > FORENSIC > DESIGN > ASSUMPTION`. `115` is `tcW w=115 type=pct` width. Never correct `Jawal`/`Compiring` silently.

---

## 1. Verdict

### **PRISMA = NO-GO (CONDITIONAL GO for subset only)**

**Full Prisma schema must NOT be created yet.**

**Why still NO-GO:**
- 6 blockers remain **TBD / BLOCKED** and sit on the critical path: **B04 `-`**, **B05 `> <` + 80%**, **B06 `664/741`**, **B10 gap 0000175**, **B11 SKU/SKUD**, **B12 P-1**, **B13b quota** (7 items counting split). They block every typed column beyond `raw_* STRING` in `device_managements` (B03–B06/B12/B13b = 6) — violating `DATA_CONFLICT_POLICY` Rules 5–7 if promoted (silent loss, import corruption B06).
- `preventive_schedules` dates (`planned_current/realized_current/planned_next`) remain `STRING raw + DATE parsed candidate` (B01 spacer provisional resolved, but dates TBD + B13a REFERENCE only).
- `call_activities.last_contact` is **RESOLVED provisional: OMITTED** (B07 A), so not required — not a blocker to GO for that entity.
- Uniques `devices.alias/subscribe_number/serial_number` remain **NOT_SAFE_TO_UNIQUE — BLOCKED** (B10/B11 + spacing `CONFLICT_LOG #1–2`).
- Enums `ComparisonOperator/GsmQuotaFlag/CorrectiveStatus/SharePointSourceType` remain raw `STRING` (B05/B13b).

**What IS GO (conditional, safe subset):**
A **partial Prisma** can be generated **now** for `READY` + `READY_WITH_CAVEATS` entities **using `raw_* STRING` fallback** for every TBD field — i.e., no typed promotion beyond provisional CONFIRM. This matches `PRISMA_READINESS` (READY 4, READY_WITH_CAVEATS 6, BLOCKED 3) and `FINAL_DOMAIN_CONTRACT` §16–17.

| Subset | Status | Prisma Action |
|---|---|---|
| `devices` structure (PK UUID, `alias_raw` STRING, `location/radio_type/serial/subscribe/gsm` STRING, `imei_1/2` nullable STRING with `"-"` raw) | **GO** | Create, **without** `@@unique` on alias/subscribe/serial (BLOCKED) |
| `groupings`/`device_groupings` (`channel_raw` STRING verbatim `SKU`) | **GO with caveat** | Create with `channel_raw` STRING; **do not** explode to junction, **do not** normalize `SKU→SKUD` |
| `reports` + `report_devices` snapshot (FK+copy) + `report_files`/`template_version` | **GO** | Create — `reports(area,period_start,period_end)` `@@unique` with caveat, `report_devices(report_id,device_id)` `@@unique` READY |
| `preventive_schedules` | **CONDITIONAL GO** | Create with `STRING` raw dates (`planned_current_raw` etc.) + `description` STRING; exclude C5 spacer; `planned_next` comment `SOURCE_TEXT Jawal`; **not** `DATE` typed |
| `call_activities` | **GO** | Create with `raw_duration STRING HH:MM:SS`, `duration_seconds INTEGER nullable` CANDIDATE, **no** `last_contact` column (B07 omitted provisional) |
| `device_managements` | **NO-GO for typed** → **GO as raw-only** | Create **only** `raw_* STRING` columns (`last_checked_raw`, `battery_raw`, `wifi_current_raw`, `wifi_prev_raw`, `wifi_comparison_raw "Compiring"`, `gsm_*_raw`, `gsm_80pct_raw`); all `parsed_*`/`GT/LT`/`quota` remain **nullable and BLOCKED** — do not hard-code `CALCULATION_RULES` |
| `preventive_inspections` (7 params) | **GO** | Create 7× `ENUM OK/NOK nullable` (store `OK/NOK`, render `O/N` per P077), `finding_note` STRING |
| `corrective_maintenances` | **GO with caveat** | Create with `DATE/STRING` nullable, **no** enum `status` (keep `STRING`) |
| `evidences` + `permit_attachments` + `import_logs`/`conflict_records` | **GO** | Create (`STRING` keys, `JSON` meta) |
| `sharepoint_references` | **CONDITIONAL GO** | Create with `url`/`display_name` STRING; `source_type` stays `STRING` `REFERENCE` (B13a), not `IMPORTED` |

**Minimum gate before FULL GO:** `CONFIRM`/`CORRECT` (not DEFER) on **B04–B06** (T4 `"-"`/`> <`/`664`) + **B13b quota** + **B10/B11** dedup — after which `device_managements` typed columns, `@@unique`, and `CALCULATION_RULES` (§1–4) can be promoted. `B08/B09` are rendering fidelity (storage READY) and do not block Prisma.

**Additional formal gate before FULL GO:** Fix `F2_DECISION_GATE_REPORT` defects — tick exactly one detail Status per blocker, split B04a/b & B13a/b, fill `Catatan PIC` for every `DEFER`, obtain human PIC signature. Until then, provisional CONFIRM stays provisional.

---

## 2. Identifier Uniqueness Audit (§6)

| Identifier | `@@unique` Now? | Verdict |
|---|---|---|
| `devices.device_id` PK | YES | **SAFE** — internal UUID |
| `report_devices(report_id, device_id)` | YES | **SAFE** — AGENTS §7 |
| `reports(area, period_start, period_end)` | YES with caveat | **SAFE** — custom period, prevent duplicate Lampung range |
| `devices.alias` raw | NO | **NOT_SAFE — BLOCKED B10/B11** — `CONFLICT_LOG #1–2` double space/`MDN_ KOORD`/`BTM_ OMM` |
| `devices.subscribe_number` | NO | **BLOCKED B10** gap 0000175 |
| `devices.serial_number` | NO | **BLOCKED** — needs dedup scan |
| `devices.gsm_number` / `imei` | NO | NOT candidate (SIM swap / null) |

Only PK + snapshot composites are safe; business uniques require `ALIAS_MATCHING_RULES` exact-match preview + PIC gap/SKU resolution (Policy Rules 5–6).

---

## 3. ENUM Audit (§6)

| ENUM | Prisma `enum` Now? | Verdict |
|---|---|---|
| `InspectionStatus OK/NOK` (null=TBD) | YES with caveat | **SAFE** — P077 `O=OK N=NOK`, graphical `☐/☑` is rendering TBD (B08) |
| `ReportStatus DRAFT/REVIEW/GENERATED/ARCHIVED` | YES with caveat | **SAFE** — pipeline, workflow TBD §24 |
| `ImportConflictStatus UNRESOLVED/RESOLVED` | YES | **SAFE** |
| `EvidenceType BATTERY/WLAN/GSM/PERMIT` | YES with caveat | **SAFE** |
| `ComparisonOperator GT/LT/EQ/UNKNOWN` | NO | **BLOCKED B05** — keep `STRING > < -` |
| `GsmQuotaFlag ABOVE_80/BELOW_80/UNKNOWN` | NO | **BLOCKED B13b** |
| `CorrectiveStatus` | NO | **BLOCKED** — no values evidenced |
| `SharePointSourceType` | NO (stays `REFERENCE`) | **BLOCKED B13b** — keep `STRING` |

Blocked enums stay `STRING` with check constraint candidate until PIC decides; do not invent values.

---

## 4. Snapshot Gate (§6)

- `report_devices` **must remain snapshot** (`device_id` FK + copies `alias_raw/serial/subscribe/gsm/imei/location/radio_type/grouping_channel_raw` + `snapshot_at`), not current `devices` only. **PASS** — `FINAL_DOMAIN_CONTRACT §2` confirms FK+copy, immutable after `GENERATED`, `report_files` versioning per AGENTS §11.4. No violation.

---

## 5. Template Fidelity Gate (§6)

- `source text` (`Jawal`, `Compiring`, `SKU`, `BFBFBF`, `115` as `tcW`), `column ordering` (grids `536/3365/…` etc.), `gridSpan` `[1,1,4,8,2]`/`[1,1,2×7]`, `vMerge restart/continue`, `tblGrid`, `tcW`, `borders single sz4`, `shading BFBFBF`, `font Aptos sz20 bold`, `jc center/va center`, `O/N` display — all **preserved** per `FORENSIC_REPORT §6` and **RESOLVED provisional** (B01 SPACER, B02/B03 PRESERVE, B08 O/N, B09 REPRODUCE). No formatting discarded for simplification. **PASS**.

---

## 6. STOP Condition

**Do NOT create** `schema.prisma`, migration, SQL, PostgreSQL tables, NestJS modules/services/controllers, TypeScript domain implementation, DOCX template, DOCX generator, UI, or API endpoint for the **BLOCKED** entities/fields. **Conditional subset** above may be scaffolding-only as design preview, but must keep `raw_* STRING` and `DEFER` annotations; formal `BLOCKER_REGISTER` stays **OPEN** until PIC ticks + signatures fix `F2_DECISION_GATE_REPORT` defects.

## Traceability

`FORENSIC_REPORT §6` grids/`BFBFBF`/`gridSpan`, `FIELD_MAPPING` `SOURCE_AMBIGUITY`/`O=OK` P077, `CONFLICT_LOG` 75 vs 76 double space/gap/SKU, `CHECKBOX_SPEC` `w:checkBox 0`, `CALCULATION_RULES` TBD, `AGENTS §5/§6/§7/§11/§15/§17/§24`. No source invented, no file modified. `PIC_SIGNOFF_QUESTIONNAIRE.md` is assistant-filled (6 CONFIRM + 7 DEFER provisional), signatures empty — therefore provisional.

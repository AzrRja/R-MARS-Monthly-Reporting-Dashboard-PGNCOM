# REPORT_LIFECYCLE_K — R-MARS (PLAN K)

**SOURCE FILES WERE NOT MODIFIED**

Generated: 2026-10-05 | Phase: PLAN K
Input: `prisma/schema.prisma` (`ReportStatus` `DRAFT/REVIEW/GENERATED/ARCHIVED`, `Report.reportVersion` Int), `FINAL_DOMAIN_CONTRACT` (2.1–2.7 READY/BLOCKED), `AUDIT_H1_REPORT` (H.1 PASS 75/75, 13 LAMP snapshot), `DOCX_TEMPLATE_INVENTORY_J` + `DOCX_INJECTION_MAP_J` + `DOCX_STRUCTURAL_VALIDATION_J` (24/24) + `DOCX_VISUAL_VALIDATION_J` (PASS), `IMPLEMENTATION_STATUS_J` (38/38)

> `PRISMA FULL DOMAIN` tetap **NO-GO** — `115` is `tcW w=115 type=pct` (B01) width.

## 1. Persisted Enum (existing — not blindly extended)

```prisma
enum ReportStatus {
  DRAFT
  REVIEW
  GENERATED
  ARCHIVED
}
```

`VALIDATING`, `GENERATING`, `VALIDATION_FAILED`, `GENERATION_FAILED`, `READY` adalah **transient** di API `overallStatus` / `report.status` response, **tidak** ditambah ke Prisma enum di Plan K. Alasan: schema raw-only sengaja pakai STRING-safe; tambah enum tanpa migration justification adalah risiko produksi. Jika diperlukan, migration terpisah dapat menambahkan.

`Report.reportVersion` (`Int @default(1)`) tetap terpisah dari `Report.templateVersion` (SHA256).

## 2. Diagram

```
DRAFT ──validate──▶ VALIDATING ──pass──▶ READY ──generate──▶ GENERATING ──success──▶ GENERATED ──archive──▶ ARCHIVED
  │                    │                     │                    │                   │
  │                    └──fail──▶ VALIDATION_FAILED              └──fail──▶ GENERATION_FAILED
  │                              │                                    │
  └──────────────────────────────┴──retry validate─────────────────────┴──retry generate
GENERATED ──regenerate (new snapshot/template)──▶ GENERATING ──▶ GENERATED (v2)
DRAFT ←── re-snapshot ←── GENERATED
```

`REVIEW` adalah gate manual opsional (`PATCH /reports/:id` `status=REVIEW`) per `AGENTS §24` workflow TBD.

## 3. State Table

| State | Meaning | Stored? | Trigger |
|---|---|---|---|
| `DRAFT` | Dibuat, snapshot mungkin belum ada | **YES** (`DRAFT`) | `POST /reports` |
| `VALIDATING` | `validateReport()` berjalan (`ReportAssemblyService.assemble` + 20 checks) | transient `overallStatus` | `POST /reports/:id/validate` |
| `READY` | `validateReport()` `passed:true` — boleh `generate`. `2.3 BLOCKED` tetap `READY` dengan `blockers` (bukan failure) | transient | `passed:true` |
| `GENERATING` | `generateReport()` pipeline 12 langkah berjalan | transient (guard `Map<reportId,Promise>`) — `Report.status` tetap `DRAFT`/`READY` sampai sukses | `POST /reports/:id/generate` |
| `GENERATED` | Minimal 1 `ReportFile` ada dan `structural+fidelity` PASS | **YES** (`GENERATED`) | sukses → `report.update {status: GENERATED, generatedAt, reportVersion++}` jika versi baru |
| `VALIDATION_FAILED` | `passed:false` (snapshot missing, period invalid) | transient | `passed:false` |
| `GENERATION_FAILED` | Template hilang, assembly `WARN→FAIL`, `structural` fail, storage fail | transient | exception `GENERATION_FAILURE`/`STRUCTURAL_VALIDATION_FAILURE` |
| `REVIEW` | Gate manual sebelum generate | **YES** (`REVIEW`) | `PATCH` |
| `ARCHIVED` | Artefak dipertahankan, tidak generate lagi | **YES** (`ARCHIVED`) | `PATCH` |

## 4. Allowed / Forbidden

| From | To | Rule |
|---|---|---|
| `DRAFT` → `VALIDATING` | OK | report + 13 `reportDevices` ada |
| `VALIDATING` → `READY` / `VALIDATION_FAILED` | OK | `passed` |
| `READY` / `DRAFT` → `GENERATING` | OK | tidak `GENERATING` (409) |
| `GENERATING` → `GENERATED` | OK | hanya jika `structural+fidelity PASS` + `ReportFile` tercatat |
| `GENERATING` → `GENERATION_FAILED` | OK | error terkategori, **tidak** `GENERATED`, version **tidak** naik |
| `GENERATED` → `GENERATING` (regenerate) | OK | idempotency cek: sama `reportVersion+templateHash+snapshotHash` → reuse |
| `GENERATED` → `DRAFT` | OK | data berubah + `reportVersion` bump + re-snapshot |
| `ARCHIVED` → `DRAFT`/`GENERATING` | **FORBIDDEN** | terminal |
| `GENERATING` → `GENERATING` | **FORBIDDEN** | `409 GENERATION_IN_PROGRESS` |
| `*` → `GENERATED` tanpa `ReportFile` | **FORBIDDEN** | |

## 5. Who Triggers

`DRAFT` user `POST /reports`; `validate` user `POST /reports/:id/validate` atau otomatis di `generate`; `generate` user `POST /reports/:id/generate` (privileged, `templatePath` dari `DocxTemplateService.TEMPLATE_PATH` server-side); `GENERATED` sistem setelah `ReportFile` ; `REVIEW`/`ARCHIVED` user `PATCH`.

## 6. Plan I/J Contract

`2.3 Device Management` `BLOCKED` (`raw STRING "-" / ">" / "<" / "664"`) **tidak** memblok `READY`/`GENERATED` — `2.1,2.2,2.4–2.7` `READY`/`READY_WITH_CAVEATS`; `2.3` warnings dipertahankan sebagai `blockers` tetapi `validation.passed` tetap `true` (20 assembly checks `PASS`). Generation hanya injeksi `Alias` untuk `2.3`, biarkan sel numerik `> < -` verbatim — template tidak dihancurkan. Snapshot `report_devices` FK+copy adalah source-of-truth (AGENTS §7).

## Traceability

`FINAL_DOMAIN_CONTRACT` (2.1–2.7), `PRISMA_GO_GATE` (CONDITIONAL GO), `IMPLEMENTATION_STATUS_J` (24/24 + 18), `AGENTS §7,§11,§24`, `F2.1` 14 detail OK.

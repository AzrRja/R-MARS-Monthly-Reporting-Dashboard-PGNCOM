# REPORT_DATA_MODEL_T — Report Operational Data Model (PLAN T)

Date: 2026-10-06 | Migration `20261006041158_plan_t_report_operational_data` (additive).

## Tables (all report-scoped, Cascade on report delete)

| Table | Key | Columns |
|---|---|---|
| `preventive_schedule_entries` | `@@unique(reportId, reportDeviceId)` | plannedCurrent/realizedCurrent/plannedNext (date strings), description (4000) |
| `call_duration_entries` | `@@unique(reportId, reportDeviceId)` | rawDuration HH:MM:SS, note |
| `device_management_entries` | `@@unique(reportId, reportDeviceId)` | 9 raw STRING columns (lastChecked…gsm80Pct), 64-char cap |
| `preventive_inspection_entries` | `@@unique(reportId, reportDeviceId, parameterCode)` | parameterCode (7 codes), status O/N/null, findingNote |
| `corrective_maintenance_entries` | `@@index(reportId)` | reportDeviceId nullable (SetNull), entryDate, aliasText/locationText, anomaly/solution (4000), status raw |
| `report_schedule_links` | `@@unique(reportId)` | url, displayName |
| `report_evidences` | `@@index(reportId)`, `@@index(reportId, reportDeviceId, evidenceType)` | evidenceType BATTERY/WLAN/GSM, fileName/objectKey/mime/size/dims/uploadedBy |

Plus 3 `REPORT_*` audit actions and relations on `Report`/`ReportDevice`.
No `Device`/`ReportDevice` column touched; snapshot immutability preserved.

## Flow

Entry → `ReportDataService` (scope-check `reportDevice.reportId`, validate,
upsert) → `REPORT_SECTION_UPDATED` audit → `ReportAssemblyService` reads maps
by `reportDeviceId` (fallback: empty) → contract rows → section injectors.

# TEMPLATE_IDENTITY_POLICY_T2 — Server-Side Template Identity (PLAN T.2)

Date: 2026-10-06

## Source of Truth

`src/report-generator/template-registry.ts`: pinned
`templateId=monthly-report-region1-lampung`,
`templateName=Monthly Report Region I Area Lampung`,
`templateVersion=2026.09`, `templateHash` = live sha256 of the DOCX file
(`e3d541…b187b`, 6,763,476 bytes — matches validator baseline).

## Enforcement

- `GET /templates/active` (all authenticated roles) exposes the identity.
- `ReportsService.create` ALWAYS resolves identity server-side and persists the
  live hash; any client `templateVersion` (incl. `"fake"`) is ignored — live
  verified: fake input → stored real hash.
- `CreateReportDto.templateVersion` is optional/deprecated (never trusted).
- Generation idempotency unchanged: `ReportWorkflowService` still matches
  `ReportFile.templateVersion === templateHash` from its own `loadZip()`.

## Security

Fake `templateVersion`/`templateHash` → ignored (create) / 400 where schema
demands format; never persisted as trusted identity. Period inversion → 400.
Bad contract → 400 `INVALID_CONTRACT_NUMBER`.

# SECURITY_TEST_REPORT_N — R-MARS (PLAN N.16)

Date: 2026-10-05 | Phase: N.16–N.17

## Backend: test/security.spec.ts — 20/20 PASS

| # | Spec Requirement | Result |
|---|---|:---:|
| 1 | unauthenticated report request rejected | PASS |
| 2 | authenticated VIEWER can read | PASS |
| 3 | VIEWER cannot generate | PASS |
| 4 | VIEWER cannot import | PASS |
| 5 | PIC can validate | PASS |
| 6 | PIC can generate | PASS |
| 7 | ADMIN can import | PASS |
| 8 | ADMIN can archive (update/delete ADMIN-only) | PASS |
| 9 | invalid JWT rejected | PASS |
| 10 | expired JWT rejected | PASS |
| 11 | download cannot cross report boundary | PASS |
| 12 | arbitrary filesystem path rejected | PASS |
| 13 | path traversal rejected | PASS |
| 14 | unknown DTO fields rejected | PASS |
| 15 | invalid IDs rejected | PASS |
| 16 | CORS rejects unauthorized origin | PASS |
| 17 | rate limit works for login/generate | PASS |
| 18 | secrets are not returned in errors | PASS |
| + | RBAC matrix enforced across controllers | PASS |
| + | passwords hashed bcrypt-12, never plaintext | PASS |

Existing backend suites unbroken: raw-only + report-assembly + docx-fidelity + report-workflow = 54/54. Total backend 74/74 PASS.

## Frontend: web/src/test/auth-security.test.tsx — 4/4 PASS

| # | Spec Requirement | Result |
|---|---|:---:|
| 19 | unauthenticated redirect to login | PASS |
| 20 | VIEWER does not see privileged actions | PASS |
| 21 | authenticated user sees dashboard (login submits, redirects) | PASS |
| + | roleCan RBAC matrix helper | PASS |

Existing frontend suites unbroken: 26/26. Total frontend 30/30 PASS.

## Regression

- Backend tsc: PASS
- Frontend tsc (web/tsconfig.json): PASS
- Frontend production build: PASS
- DOCX structural: 24/24 PASS (node scripts/validate_generated_docx.js)
- DOCX visual: 7/7 PASS (DOCX_VISUAL_VALIDATION_J.md, Gotenberg 8, already validated — not regenerated)

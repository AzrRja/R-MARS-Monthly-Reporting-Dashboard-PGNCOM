# UAT_PERFORMANCE_R — Sanity Timings (PLAN R §30)

Date: 2026-10-06 | Local dev (Windows, Postgres localhost:5435). Sanity only, not a benchmark.

| Operation | Approx |
|---|---|
| CSV preview (75 rows) | ~29 ms |
| CSV import (idempotent hit) | ~24 ms |
| XLSX preview (75 rows) | ~58 ms |
| XLSX import (idempotent hit) | ~23 ms |
| Report validation (13-row snapshot) | ~19 ms |
| Report generate (reuse path) | ~58 ms |

No pathological behavior observed. Fresh 75-row XLSX commit path is covered by
unit/integration tests rather than timed live (live DB already held the data).

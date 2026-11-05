# Integration Test Setup

This guide describes how to run the R-MARS PostgreSQL integration tests
using an isolated Docker test database.

## Prerequisites

- Docker Desktop (or equivalent) installed and running
- Node.js and npm configured for this project
- All project dependencies installed (`npm install`)

## 1. Configure the Test Environment

```powershell
Copy-Item .env.test.example .env.test
```

Edit `.env.test` and replace the placeholder with a strong test-only password:

```
POSTGRES_PASSWORD=<YOUR_STRONG_TEST_PASSWORD>
```

> **Warning:** Never use your development or production database password.
> The `.env.test` file is ignored by Git and must never be committed.

## 2. Start the Test Database

```powershell
docker compose -f docker-compose.test.yml --env-file .env.test up -d
```

Wait for the container to become healthy:

```powershell
docker compose -f docker-compose.test.yml ps
```

Expected output shows `postgres-test` with status `(healthy)`.

## 3. Verify Database Identity

Before applying migrations, confirm you are targeting the correct database:

```powershell
$env:DATABASE_URL = "postgresql://rmars_test:<YOUR_PASSWORD>@localhost:5436/rmars_test"
```

Replace `<YOUR_PASSWORD>` with the value from your `.env.test`.

> **Critical:** Verify the host is `localhost`, the port is `5436`, and the
> database name is `rmars_test`. Never substitute `rmars_dev` or `rmars_prod`.

## 4. Apply Migrations

```powershell
npx prisma migrate deploy
```

This applies all 11 migrations including the Phase 2I-B referential integrity
migration (`20261021120000_referential_integrity_hardening`).

Verify migration status:

```powershell
npx prisma migrate status
```

All migrations should show as applied.

## 5. Seed Required Test Data

The integration tests require an active `LAMPUNG` area record. Run this SQL
using Prisma's execute command:

```powershell
@"
INSERT INTO areas (id, code, name, region, is_active, sort_order, created_at, updated_at)
VALUES ('seed-lampung', 'LAMPUNG', 'Lampung', 'REGION I', true, 0, NOW(), NOW())
ON CONFLICT (code) DO NOTHING;
"@ | npx prisma db execute --stdin
```

Alternatively, connect with `psql` or another PostgreSQL client:

```powershell
psql "postgresql://rmars_test:<YOUR_PASSWORD>@localhost:5436/rmars_test"
```

Then run the INSERT statement above.

## 6. Run Integration Tests

Run both integration test suites serially:

```powershell
npx jest test/integration-report-generation.spec.ts test/integration-transaction-safety.spec.ts --runInBand
```

Or use the existing npm script (runs only the original suite):

```powershell
npm run test:integration
```

### Interpreting Results

- **PASS**: Test executed and all assertions succeeded.
- **FAIL**: Test executed but one or more assertions failed. Investigate the error output.
- **SKIPPED**: Test was intentionally skipped (e.g., Tests C1/C2 skip if the Phase 2I-B migration is not applied). A skip is not a pass.
- **BLOCKED**: Test could not run due to a missing prerequisite (e.g., DATABASE_URL not set, safety guard rejection).

## 7. Stop the Test Database

To stop the container while preserving test data (for re-running tests later):

```powershell
docker compose -f docker-compose.test.yml down
```

To stop and permanently delete all test data:

```powershell
docker compose -f docker-compose.test.yml down -v
```

> **Warning:** `down -v` destroys the `rmars-test-pgdata` volume and all data
> within it. This cannot be undone. You will need to re-apply migrations and
> re-seed data before running tests again.

## Safety Notes

- The test database runs on port **5436** to avoid conflicting with local PostgreSQL (5432).
- The test container binds to **127.0.0.1** only — it is not accessible from other machines.
- The test volume `rmars-test-pgdata` is completely isolated from the production volume `rmars-pgdata`.
- Integration tests have built-in safety guards that reject any database not named `rmars_dev`, `rmars_test`, or `rmars_integration` on localhost.
- Tests create and clean up their own records. They do not modify unrelated data.
- Never run integration tests against a database containing valuable data.

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Container fails to start | Check `.env.test` has a valid `POSTGRES_PASSWORD` |
| `pg_isready` fails | Wait longer; check `docker compose logs postgres-test` |
| Migration fails | Verify `DATABASE_URL` points to `localhost:5436/rmars_test` |
| Test fails with `INVALID_AREA` | Seed the LAMPUNG area (Step 5) |
| Test fails with safety guard error | Verify DATABASE_URL host and database name |
| Port 5436 already in use | Stop the other service using that port, or change the port mapping in `docker-compose.test.yml` |

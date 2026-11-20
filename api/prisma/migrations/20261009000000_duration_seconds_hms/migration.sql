-- T.7 A: canonical duration in SECONDS, backfilled from durationMinutes × 60 (exact, no reinterpretation).
-- Accept HH:MM:SS at API boundary, store total seconds. Display/render always HH:MM:SS.
-- Total sums seconds, carries over correctly (59:45 + 0:30 = 1:00:15).

ALTER TABLE "call_duration_entries" ADD COLUMN IF NOT EXISTS "duration_seconds" INTEGER;

-- Backfill: exact conversion minutes × 60 for existing canonical minute rows.
-- No reinterpretation of legacy rawDuration strings (they remain in rawDuration column).
UPDATE "call_duration_entries"
SET "duration_seconds" = "duration_minutes" * 60
WHERE "duration_minutes" IS NOT NULL AND "duration_seconds" IS NULL;

-- Optional: index for per-device lookups already exists on (report_id, report_device_id)
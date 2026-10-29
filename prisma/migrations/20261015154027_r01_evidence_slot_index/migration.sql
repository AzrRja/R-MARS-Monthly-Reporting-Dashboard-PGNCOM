-- R-01-3: up to two evidence images per (report, device, category).
--
-- Safe, non-destructive:
--   1. Add slot_index with DEFAULT 0 — all EXISTING rows keep their data and
--      receive slot_index = 0 (no discard/overwrite/reassign).
--   2. Replace the 3-column unique index with a 4-column one that includes
--      slot_index, allowing a second row per category at slot 1 while keeping
--      1 row per (report, device, category, slot) — the DB is the concurrency
--      backstop (no count-then-insert race).

-- 1) Add the column (nullable-safe, backfilled to 0 by the default).
ALTER TABLE "report_evidences" ADD COLUMN "slot_index" INTEGER NOT NULL DEFAULT 0;

-- 2) Swap the unique constraint: existing 3-column index → 4-column index.
--    (index name is Prisma's default for the former @@unique.)
DROP INDEX "report_evidences_report_id_report_device_id_evidence_type_key";
CREATE UNIQUE INDEX "report_evidences_report_id_report_device_id_evidence_type_slot_key"
  ON "report_evidences"("report_id", "report_device_id", "evidence_type", "slot_index");

-- 3) Guard the domain at the database level: slot_index must be 0 or 1.
--    (CHECK added after backfill; existing rows are all 0, so it validates.)
ALTER TABLE "report_evidences"
  ADD CONSTRAINT "report_evidences_slot_index_check" CHECK ("slot_index" IN (0, 1));

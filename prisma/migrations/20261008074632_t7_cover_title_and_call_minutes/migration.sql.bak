-- T.7: canonical cover title (read-only) + canonical call minutes.
-- Index DROP/RENAME below are NO-OP guards: earlier migrations created the slot
-- unique index under two different names depending on introspection path.
-- Guarded so fresh + existing databases converge to the same state.
DROP INDEX IF EXISTS "report_evidences_report_id_report_device_id_evidence_type_idx";
DROP INDEX IF EXISTS "report_evidences_report_id_device_type_key";

-- AlterTable
ALTER TABLE "call_duration_entries" ADD COLUMN IF NOT EXISTS "duration_minutes" INTEGER;

-- AlterTable
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "title" TEXT NOT NULL DEFAULT 'Monthly Report Region 1';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE indexname = 'report_evidences_report_id_report_device_id_evidence_type_key'
  ) THEN
    CREATE UNIQUE INDEX "report_evidences_report_id_report_device_id_evidence_type_key"
      ON "report_evidences"("report_id", "report_device_id", "evidence_type");
  END IF;
END $$;

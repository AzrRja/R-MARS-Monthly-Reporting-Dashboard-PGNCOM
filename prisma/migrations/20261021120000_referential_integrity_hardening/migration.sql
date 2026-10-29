-- Phase 2I-B: Referential integrity hardening
--
-- 1. ReportDevice.device: Explicitly set onDelete to Restrict.
--    This documents the intended behavior: Device masters must not be deleted
--    while report snapshots reference them. PostgreSQL defaults to Restrict
--    when no action is specified, so this is a documentation-only change with
--    no runtime behavior difference. The explicit declaration prevents future
--    accidental changes and makes the intent clear in the schema.
--
-- 2. ImportLog.report: Set onDelete to SetNull.
--    ImportLogs document import history independently of reports. When a Report
--    is deleted (e.g., during cleanup or re-creation), the ImportLog should
--    remain as an audit trail with reportId set to null. The FK is already
--    nullable, and application code already handles null reportId (master
--    device imports set reportId: null explicitly).

-- No ALTER needed for ReportDevice.device: PostgreSQL default is already RESTRICT.
-- This change is schema-documentation only; Prisma generates no SQL for it.

-- ImportLog.report: Add ON DELETE SET NULL to the foreign key constraint.
-- First drop the existing constraint, then recreate with SET NULL.
ALTER TABLE "import_logs" DROP CONSTRAINT IF EXISTS "import_logs_report_id_fkey";
ALTER TABLE "import_logs" ADD CONSTRAINT "import_logs_report_id_fkey"
  FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE SET NULL ON UPDATE CASCADE;

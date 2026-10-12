-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('IMPORT_PREVIEW', 'IMPORT_EXECUTED', 'IMPORT_REUSED', 'CONFLICT_DETECTED', 'CONFLICT_RESOLVED', 'REPORT_VALIDATED', 'REPORT_GENERATED', 'REPORT_ARCHIVED');

-- AlterEnum
ALTER TYPE "ImportConflictResolution" ADD VALUE 'REVIEWED';

-- AlterTable
ALTER TABLE "conflict_records" ADD COLUMN     "resolution_meta" TEXT,
ADD COLUMN     "resolution_type" TEXT,
ADD COLUMN     "resolved_at" TIMESTAMP(3),
ADD COLUMN     "resolved_by" TEXT;

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "actor_user_id" TEXT NOT NULL,
    "actor_role" TEXT NOT NULL,
    "action" "AuditAction" NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "metadata" TEXT,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_action_created_at_idx" ON "audit_logs"("action", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_actor_user_id_created_at_idx" ON "audit_logs"("actor_user_id", "created_at");

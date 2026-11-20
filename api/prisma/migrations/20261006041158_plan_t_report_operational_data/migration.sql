-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'REPORT_SECTION_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'REPORT_EVIDENCE_UPLOADED';
ALTER TYPE "AuditAction" ADD VALUE 'REPORT_EVIDENCE_DELETED';

-- CreateTable
CREATE TABLE "preventive_schedule_entries" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "report_device_id" TEXT NOT NULL,
    "planned_current" TEXT,
    "realized_current" TEXT,
    "description" TEXT,
    "planned_next" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "preventive_schedule_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "call_duration_entries" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "report_device_id" TEXT NOT NULL,
    "raw_duration" TEXT,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "call_duration_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_management_entries" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "report_device_id" TEXT NOT NULL,
    "last_checked_raw" TEXT,
    "battery_level_raw" TEXT,
    "wifi_current_raw" TEXT,
    "wifi_prev_raw" TEXT,
    "wifi_comparison_raw" TEXT,
    "gsm_current_raw" TEXT,
    "gsm_prev_raw" TEXT,
    "gsm_comparison_raw" TEXT,
    "gsm_80pct_raw" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "device_management_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "preventive_inspection_entries" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "report_device_id" TEXT NOT NULL,
    "parameter_code" TEXT NOT NULL,
    "status" TEXT,
    "finding_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "preventive_inspection_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corrective_maintenance_entries" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "report_device_id" TEXT,
    "entry_date" TEXT,
    "alias_text" TEXT,
    "location_text" TEXT,
    "anomaly" TEXT,
    "solution" TEXT,
    "status" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "corrective_maintenance_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_schedule_links" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "url" TEXT,
    "display_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_schedule_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_evidences" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "report_device_id" TEXT NOT NULL,
    "evidence_type" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "object_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size" INTEGER,
    "width" INTEGER,
    "height" INTEGER,
    "uploaded_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_evidences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "preventive_schedule_entries_report_id_idx" ON "preventive_schedule_entries"("report_id");

-- CreateIndex
CREATE UNIQUE INDEX "preventive_schedule_entries_report_id_report_device_id_key" ON "preventive_schedule_entries"("report_id", "report_device_id");

-- CreateIndex
CREATE INDEX "call_duration_entries_report_id_idx" ON "call_duration_entries"("report_id");

-- CreateIndex
CREATE UNIQUE INDEX "call_duration_entries_report_id_report_device_id_key" ON "call_duration_entries"("report_id", "report_device_id");

-- CreateIndex
CREATE INDEX "device_management_entries_report_id_idx" ON "device_management_entries"("report_id");

-- CreateIndex
CREATE UNIQUE INDEX "device_management_entries_report_id_report_device_id_key" ON "device_management_entries"("report_id", "report_device_id");

-- CreateIndex
CREATE INDEX "preventive_inspection_entries_report_id_idx" ON "preventive_inspection_entries"("report_id");

-- CreateIndex
CREATE UNIQUE INDEX "preventive_inspection_entries_report_id_report_device_id_pa_key" ON "preventive_inspection_entries"("report_id", "report_device_id", "parameter_code");

-- CreateIndex
CREATE INDEX "corrective_maintenance_entries_report_id_idx" ON "corrective_maintenance_entries"("report_id");

-- CreateIndex
CREATE UNIQUE INDEX "report_schedule_links_report_id_key" ON "report_schedule_links"("report_id");

-- CreateIndex
CREATE INDEX "report_evidences_report_id_idx" ON "report_evidences"("report_id");

-- CreateIndex
CREATE INDEX "report_evidences_report_id_report_device_id_evidence_type_idx" ON "report_evidences"("report_id", "report_device_id", "evidence_type");

-- AddForeignKey
ALTER TABLE "preventive_schedule_entries" ADD CONSTRAINT "preventive_schedule_entries_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preventive_schedule_entries" ADD CONSTRAINT "preventive_schedule_entries_report_device_id_fkey" FOREIGN KEY ("report_device_id") REFERENCES "report_devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_duration_entries" ADD CONSTRAINT "call_duration_entries_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_duration_entries" ADD CONSTRAINT "call_duration_entries_report_device_id_fkey" FOREIGN KEY ("report_device_id") REFERENCES "report_devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_management_entries" ADD CONSTRAINT "device_management_entries_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_management_entries" ADD CONSTRAINT "device_management_entries_report_device_id_fkey" FOREIGN KEY ("report_device_id") REFERENCES "report_devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preventive_inspection_entries" ADD CONSTRAINT "preventive_inspection_entries_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preventive_inspection_entries" ADD CONSTRAINT "preventive_inspection_entries_report_device_id_fkey" FOREIGN KEY ("report_device_id") REFERENCES "report_devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corrective_maintenance_entries" ADD CONSTRAINT "corrective_maintenance_entries_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corrective_maintenance_entries" ADD CONSTRAINT "corrective_maintenance_entries_report_device_id_fkey" FOREIGN KEY ("report_device_id") REFERENCES "report_devices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_schedule_links" ADD CONSTRAINT "report_schedule_links_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_evidences" ADD CONSTRAINT "report_evidences_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_evidences" ADD CONSTRAINT "report_evidences_report_device_id_fkey" FOREIGN KEY ("report_device_id") REFERENCES "report_devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

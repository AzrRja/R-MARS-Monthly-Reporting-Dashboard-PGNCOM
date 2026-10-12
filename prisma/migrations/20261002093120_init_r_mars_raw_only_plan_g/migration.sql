-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('DRAFT', 'REVIEW', 'GENERATED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ImportConflictResolution" AS ENUM ('UNRESOLVED', 'RESOLVED');

-- CreateTable
CREATE TABLE "reports" (
    "id" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "period_start" TIMESTAMP(3) NOT NULL,
    "period_end" TIMESTAMP(3) NOT NULL,
    "contract_number" TEXT,
    "template_version" TEXT NOT NULL,
    "report_version" INTEGER NOT NULL DEFAULT 1,
    "status" "ReportStatus" NOT NULL DEFAULT 'DRAFT',
    "generated_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "devices" (
    "id" TEXT NOT NULL,
    "alias_raw" TEXT NOT NULL,
    "alias_normalized" TEXT,
    "location" TEXT NOT NULL,
    "radio_type" TEXT NOT NULL,
    "serial_number" TEXT NOT NULL,
    "subscribe_number" TEXT NOT NULL,
    "gsm_number" TEXT,
    "imei_1" TEXT,
    "imei_2" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_devices" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "device_id" TEXT NOT NULL,
    "alias_raw" TEXT NOT NULL,
    "alias_normalized" TEXT,
    "serial_number_raw" TEXT NOT NULL,
    "subscribe_number_raw" TEXT NOT NULL,
    "gsm_number_raw" TEXT,
    "imei_1_raw" TEXT,
    "imei_2_raw" TEXT,
    "location_raw" TEXT NOT NULL,
    "radio_type_raw" TEXT NOT NULL,
    "grouping_channel_raw" TEXT,
    "snapshot_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permit_attachments" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "object_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size" INTEGER,
    "uploaded_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permit_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_logs" (
    "id" TEXT NOT NULL,
    "report_id" TEXT,
    "source_name" TEXT NOT NULL,
    "source_type" TEXT NOT NULL,
    "file_name" TEXT,
    "file_hash" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "inserted" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conflict_records" (
    "id" TEXT NOT NULL,
    "import_log_id" TEXT NOT NULL,
    "field_name" TEXT NOT NULL,
    "source_value" TEXT NOT NULL,
    "existing_value" TEXT,
    "source_name" TEXT,
    "normalized_match" TEXT,
    "resolution" "ImportConflictResolution" NOT NULL DEFAULT 'UNRESOLVED',
    "decided_by" TEXT,
    "decided_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conflict_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_files" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "file_type" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "object_key" TEXT NOT NULL,
    "template_version" TEXT NOT NULL,
    "file_size" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_files_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "reports_area_period_start_idx" ON "reports"("area", "period_start");

-- CreateIndex
CREATE UNIQUE INDEX "reports_area_period_start_period_end_key" ON "reports"("area", "period_start", "period_end");

-- CreateIndex
CREATE INDEX "devices_alias_raw_idx" ON "devices"("alias_raw");

-- CreateIndex
CREATE INDEX "devices_subscribe_number_idx" ON "devices"("subscribe_number");

-- CreateIndex
CREATE INDEX "devices_serial_number_idx" ON "devices"("serial_number");

-- CreateIndex
CREATE INDEX "report_devices_report_id_idx" ON "report_devices"("report_id");

-- CreateIndex
CREATE INDEX "report_devices_device_id_idx" ON "report_devices"("device_id");

-- CreateIndex
CREATE UNIQUE INDEX "report_devices_report_id_device_id_key" ON "report_devices"("report_id", "device_id");

-- CreateIndex
CREATE INDEX "permit_attachments_report_id_idx" ON "permit_attachments"("report_id");

-- CreateIndex
CREATE INDEX "import_logs_report_id_idx" ON "import_logs"("report_id");

-- CreateIndex
CREATE INDEX "conflict_records_import_log_id_idx" ON "conflict_records"("import_log_id");

-- CreateIndex
CREATE INDEX "report_files_report_id_idx" ON "report_files"("report_id");

-- AddForeignKey
ALTER TABLE "report_devices" ADD CONSTRAINT "report_devices_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_devices" ADD CONSTRAINT "report_devices_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permit_attachments" ADD CONSTRAINT "permit_attachments_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_logs" ADD CONSTRAINT "import_logs_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conflict_records" ADD CONSTRAINT "conflict_records_import_log_id_fkey" FOREIGN KEY ("import_log_id") REFERENCES "import_logs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_files" ADD CONSTRAINT "report_files_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

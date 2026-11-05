-- CreateEnum
CREATE TYPE "DeviceCondition" AS ENUM ('BELUM_DIPERIKSA', 'BAIK', 'KURANG_BAIK', 'MAINTENANCE', 'SEDANG_DIPERBAIKI');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'DEVICE_CONDITION_CHANGED';
ALTER TYPE "AuditAction" ADD VALUE 'DEVICE_UPDATED';

-- AlterTable
ALTER TABLE "devices" ADD COLUMN     "condition" "DeviceCondition" NOT NULL DEFAULT 'BELUM_DIPERIKSA',
ADD COLUMN     "last_condition_updated_at" TIMESTAMP(3),
ADD COLUMN     "last_condition_updated_by" TEXT,
ADD COLUMN     "maintenance_notes" TEXT;

-- CreateTable
CREATE TABLE "user_areas" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "area_code" TEXT NOT NULL,
    "granted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "granted_by" TEXT,

    CONSTRAINT "user_areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_condition_history" (
    "id" TEXT NOT NULL,
    "device_id" TEXT NOT NULL,
    "previous_condition" "DeviceCondition",
    "new_condition" "DeviceCondition" NOT NULL,
    "note" TEXT,
    "changed_by" TEXT NOT NULL,
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_condition_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_areas_user_id_idx" ON "user_areas"("user_id");

-- CreateIndex
CREATE INDEX "user_areas_area_code_idx" ON "user_areas"("area_code");

-- CreateIndex
CREATE UNIQUE INDEX "user_areas_user_id_area_code_key" ON "user_areas"("user_id", "area_code");

-- CreateIndex
CREATE INDEX "device_condition_history_device_id_idx" ON "device_condition_history"("device_id");

-- CreateIndex
CREATE INDEX "device_condition_history_changed_by_idx" ON "device_condition_history"("changed_by");

-- AddForeignKey
ALTER TABLE "user_areas" ADD CONSTRAINT "user_areas_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_condition_history" ADD CONSTRAINT "device_condition_history_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "report_evidences_report_id_report_device_id_evidence_type_slot_" RENAME TO "report_evidences_report_id_report_device_id_evidence_type_s_key";

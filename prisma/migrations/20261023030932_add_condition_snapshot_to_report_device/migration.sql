-- AlterTable
ALTER TABLE "report_devices" ADD COLUMN     "condition_snapshot" "DeviceCondition",
ADD COLUMN     "maintenance_notes_snapshot" TEXT;

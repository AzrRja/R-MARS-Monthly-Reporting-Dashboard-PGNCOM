-- CreateIndex unique evidence slot per report/device/type (PLAN T.3)
CREATE UNIQUE INDEX "report_evidences_report_id_device_type_key" ON "report_evidences"("report_id", "report_device_id", "evidence_type");

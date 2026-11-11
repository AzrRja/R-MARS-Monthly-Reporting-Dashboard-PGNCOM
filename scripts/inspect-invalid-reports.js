const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  const invalidAreas = ['JAMBI', 'BENGKULU'];
  const invalidReportIds = [];

  for (const area of invalidAreas) {
    console.log(`\n========== REPORTS FOR AREA: ${area} ==========`);
    const reports = await p.report.findMany({ where: { area }, include: { reportDevices: true, permitAttachments: true, reportFiles: true } });

    if (reports.length === 0) {
      console.log('  No reports found.');
      continue;
    }

    for (const r of reports) {
      invalidReportIds.push(r.id);
      console.log(`\n  Report ID: ${r.id}`);
      console.log(`  Title: ${r.title}`);
      console.log(`  Region: ${r.region}, Area: ${r.area}`);
      console.log(`  Period: ${r.periodStart.toISOString().slice(0,10)} - ${r.periodEnd.toISOString().slice(0,10)}`);
      console.log(`  Status: ${r.status}`);
      console.log(`  TemplateVersion: ${r.templateVersion}`);
      console.log(`  CreatedAt: ${r.createdAt.toISOString()}`);
      console.log(`  ContractNumber: ${r.contractNumber || 'null'}`);
      console.log(`  GeneratedDocxPath: ${r.generatedDocxPath || 'null'}`);
      console.log(`  GeneratedPdfPath: ${r.generatedPdfPath || 'null'}`);
      console.log(`  SnapshotDeviceCount: ${r.snapshotDeviceCount ?? 'null'}`);
      console.log(`  ReportDevices: ${r.reportDevices.length}`);
      console.log(`  PermitAttachments: ${r.permitAttachments.length}`);
      console.log(`  ReportFiles: ${r.reportFiles.length}`);

      const rdIds = r.reportDevices.map(rd => rd.id);

      // Check all section-entry tables that reference reportId directly
      const prevSchedule = await p.preventiveScheduleEntry.count({ where: { reportId: r.id } });
      const callDuration = await p.callDurationEntry.count({ where: { reportId: r.id } });
      const devMgmt = await p.deviceManagementEntry.count({ where: { reportId: r.id } });
      const prevInsp = await p.preventiveInspectionEntry.count({ where: { reportId: r.id } });
      const corrMaint = await p.correctiveMaintenanceEntry.count({ where: { reportId: r.id } });
      const schedLink = await p.reportScheduleLink.count({ where: { reportId: r.id } });
      const reportEvidence = await p.reportEvidence.count({ where: { reportId: r.id } });

      console.log(`  PreventiveScheduleEntry: ${prevSchedule}`);
      console.log(`  CallDurationEntry: ${callDuration}`);
      console.log(`  DeviceManagementEntry: ${devMgmt}`);
      console.log(`  PreventiveInspectionEntry: ${prevInsp}`);
      console.log(`  CorrectiveMaintenanceEntry: ${corrMaint}`);
      console.log(`  ReportScheduleLink: ${schedLink}`);
      console.log(`  ReportEvidence: ${reportEvidence}`);

      // Check entries that reference reportDeviceId
      if (rdIds.length > 0) {
        const prevInspRd = await p.preventiveInspectionEntry.count({ where: { reportDeviceId: { in: rdIds } } });
        const corrMaintRd = await p.correctiveMaintenanceEntry.count({ where: { reportDeviceId: { in: rdIds } } });
        console.log(`  PreventiveInspectionEntry (via reportDevice): ${prevInspRd}`);
        console.log(`  CorrectiveMaintenanceEntry (via reportDevice): ${corrMaintRd}`);
      }

      const auditLogs = await p.auditLog.count({ where: { entityType: 'Report', entityId: r.id } });
      console.log(`  AuditLogs: ${auditLogs}`);
    }
  }

  // Summary
  console.log('\n========== SUMMARY ==========');
  console.log(`Total invalid-area reports: ${invalidReportIds.length}`);
  console.log(`Report IDs: ${invalidReportIds.join(', ')}`);

  // Verify cascade config from schema perspective
  console.log('\n========== CASCADE ANALYSIS ==========');
  console.log('Report -> ReportDevice: onDelete Cascade (schema line 164)');
  console.log('Report -> PermitAttachment: onDelete Cascade (schema line 191)');
  console.log('Report -> ImportLog: onDelete SetNull (schema line 212)');
  console.log('Report -> PreventiveScheduleEntry: onDelete Cascade (schema line 277)');
  console.log('Report -> CallDurationEntry: onDelete Cascade (schema line 296)');
  console.log('Report -> DeviceManagementEntry: onDelete Cascade (schema line 320)');
  console.log('Report -> PreventiveInspectionEntry: onDelete Cascade (schema line 338)');
  console.log('Report -> CorrectiveMaintenanceEntry: onDelete Cascade (schema line 359)');
  console.log('Report -> ReportScheduleLink: onDelete Cascade (schema line 374)');
  console.log('Report -> ReportEvidence: onDelete Cascade (schema line 394)');
  console.log('Report -> ReportFile: onDelete Cascade (schema line 413)');
  console.log('Report -> AuditLog: NO FK relation (entityType/entityId are plain strings)');
  console.log('ReportDevice -> Device: onDelete Restrict (schema line 165) — but reportDevices have null deviceId for test reports');

  await p.$disconnect();
})();

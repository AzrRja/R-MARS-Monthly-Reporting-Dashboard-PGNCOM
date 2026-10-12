import { Injectable } from '@nestjs/common';
import { ReportAssemblyService } from '../report-assembly/report-assembly.service';
import { ValidateReportResponseDto } from './dto/report-workflow.dto';

@Injectable()
export class ReportValidationService {
  constructor(private readonly assembly: ReportAssemblyService) {}

  async validateReport(reportId: string): Promise<ValidateReportResponseDto> {
    const data = await this.assembly.assemble(reportId);
    const sections = [
      { key: '2.1_preventive_schedules' as const, label: '2.1' },
      { key: '2.2_call_activities' as const, label: '2.2' },
      { key: '2.3_device_managements' as const, label: '2.3' },
      { key: '2.4_preventive_inspections' as const, label: '2.4' },
      { key: '2.5_corrective_maintenances' as const, label: '2.5' },
      { key: '2.6_schedule_realization' as const, label: '2.6' },
      { key: '2.7_evidences' as const, label: '2.7' },
    ];

    const resultSections = sections.map(s => {
      const sec = (data.sections as any)[s.key];
      if (!sec) return { section: s.label, status: 'UNKNOWN', blockers: [], warnings: ['missing section in assembly'] };
      const warnings: string[] = [];
      if (sec.status === 'BLOCKED') warnings.push('Section is BLOCKED — generation not allowed until blockers resolve');
      if (s.key === '2.3_device_managements' && sec.status === 'BLOCKED') warnings.push('2.3 controlled values incomplete — see blockers');
      return {
        section: s.label,
        status: sec.status as string,
        blockers: (sec.blockers || []) as string[],
        warnings,
      };
    });

    const criticalFailed = resultSections.some(s => s.status === 'BLOCKED' && s.section !== '2.3');
    const hasBlockedWithRaw = resultSections.find(s => s.section === '2.3')?.status === 'BLOCKED';
    const passed = data.validation.passed && !criticalFailed;
    const overallStatus = passed ? (hasBlockedWithRaw ? 'READY' : 'READY') : 'VALIDATION_FAILED';
    const statusForDto = passed ? 'READY' : 'VALIDATION_FAILED';

    if (hasBlockedWithRaw && passed) {
      resultSections.find(s => s.section === '2.3')!.warnings.push('BLOCKED_WITH_RAW — DOCX generation allowed with caveats (only Alias injected for 2.3)');
    }

    return {
      reportId: data.metadata.id,
      passed,
      overallStatus: statusForDto,
      sections: resultSections,
      checks: data.validation.checks as any,
      validatedAt: new Date().toISOString(),
    };
  }
}

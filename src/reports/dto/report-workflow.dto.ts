// DTOs for Plan K — no Prisma entity exposure, per §13

export class ValidateReportResponseDto {
  reportId!: string;
  passed!: boolean;
  overallStatus!: string;
  sections!: { section: string; status: string; blockers: string[]; warnings: string[] }[];
  checks!: { id: string; status: string; message: string }[];
  validatedAt!: string;
}

export class GenerateReportResponseDto {
  reportId!: string;
  status!: string;
  reused!: boolean;
  reportFile!: { id: string; fileName: string; objectKey: string; fileType: string; templateVersion: string; fileSize: number | null; createdAt: string } | null;
  sourceHash!: string;
  generatedHash!: string | null;
  validation!: { pre: any; post: any; fidelity: any };
  generatedAt!: string | null;
}

export class ReportSummaryDto {
  id!: string;
  region!: string;
  area!: string;
  periodStart!: string;
  periodEnd!: string;
  contractNumber!: string | null;
  templateVersion!: string;
  reportVersion!: number;
  status!: string;
  generatedAt!: string | null;
  createdAt!: string;
  updatedAt!: string;
}

export class ReportFileDto {
  id!: string;
  reportId!: string;
  fileType!: string;
  fileName!: string;
  objectKey!: string;
  templateVersion!: string;
  fileSize!: number | null;
  createdAt!: string;
}

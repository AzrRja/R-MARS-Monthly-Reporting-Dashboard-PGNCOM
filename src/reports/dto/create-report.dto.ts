import { IsString, IsNotEmpty, IsOptional, IsDateString, IsIn } from 'class-validator';

export class CreateReportDto {
  @IsString()
  @IsNotEmpty()
  region!: string;

  @IsString()
  @IsNotEmpty()
  area!: string;

  @IsDateString()
  periodStart!: string;

  @IsDateString()
  periodEnd!: string;

  @IsString()
  @IsOptional()
  contractNumber?: string | null;

  // DEPRECATED client hint — accepted but ALWAYS ignored. The server resolves the
  // active template from its own registry (template-registry.ts). Never trusted.
  @IsString()
  @IsOptional()
  templateVersion?: string | null;

  // T.7: title is server-owned ('Monthly Report Region 1'). Accepted but ALWAYS
  // ignored — any client-supplied value is replaced by the canonical constant.
  @IsString()
  @IsOptional()
  title?: string | null;
}

export class UpdateReportDto {
  @IsString()
  @IsOptional()
  @IsIn(['DRAFT', 'REVIEW', 'GENERATED', 'ARCHIVED'])
  status?: string;

  @IsDateString()
  @IsOptional()
  periodStart?: string;

  @IsDateString()
  @IsOptional()
  periodEnd?: string;

  @IsString()
  @IsOptional()
  contractNumber?: string | null;

  @IsString()
  @IsOptional()
  title?: string | null;

  @IsString()
  @IsOptional()
  area?: string;

  @IsDateString()
  @IsOptional()
  generatedAt?: string | null;
}

import { IsString, IsNotEmpty, IsOptional, IsIn, MaxLength } from 'class-validator';

export class CreateImportLogDto {
  @IsString()
  @IsOptional()
  reportId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  sourceName!: string;

  @IsString()
  @IsNotEmpty()
  @IsIn(['DEVICES_CSV', 'DEVICES_XLSX', 'GROUPING_CSV', 'MASTER_XLSX', 'CSV', 'XLSX'])
  sourceType!: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  fileName?: string;

  @IsString()
  @IsOptional()
  @MaxLength(128)
  fileHash?: string;
}

export class AddConflictDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  fieldName!: string;

  @IsString()
  @IsNotEmpty()
  sourceValue!: string;

  @IsString()
  @IsOptional()
  existingValue?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  sourceName?: string;

  @IsString()
  @IsOptional()
  normalizedMatch?: string;
}

export class ResolveConflictDto {
  @IsString()
  @IsOptional()
  @MaxLength(128)
  decidedBy?: string;

  @IsString()
  @IsOptional()
  @IsIn(['KEEP_EXISTING', 'ACCEPT_SOURCE', 'MARK_AS_REVIEWED'])
  resolution?: string;
}

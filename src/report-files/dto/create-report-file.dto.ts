import { IsString, IsNotEmpty, IsOptional, IsInt, MaxLength, Matches } from 'class-validator';

export class CreateReportFileDto {
  @IsString()
  @IsNotEmpty()
  reportId!: string;

  @IsString()
  @IsNotEmpty()
  fileType!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @Matches(/^[^\\/<>:"|?*\x00-\x1F]+$/, { message: 'fileName must not contain path separators or control characters' })
  fileName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  @Matches(/^(?!.*\.\.)[^\\<>:"|?*\x00-\x1F]+$/, { message: 'objectKey must not contain path traversal or control characters' })
  objectKey!: string;

  @IsString()
  @IsNotEmpty()
  templateVersion!: string;

  @IsInt()
  @IsOptional()
  fileSize?: number;
}

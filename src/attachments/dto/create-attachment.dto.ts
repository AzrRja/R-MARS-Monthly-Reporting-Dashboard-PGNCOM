import { IsString, IsNotEmpty, IsOptional, IsInt, MaxLength, Max, Matches, IsIn } from 'class-validator';

export class CreatePermitAttachmentDto {
  @IsString()
  @IsNotEmpty()
  reportId!: string;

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
  @IsIn(['application/pdf', 'image/jpeg', 'image/png'], { message: 'mimeType must be application/pdf, image/jpeg, or image/png' })
  mimeType!: string;

  @IsInt()
  @IsOptional()
  @Max(10 * 1024 * 1024, { message: 'fileSize must not exceed 10MB' })
  fileSize?: number | null;

  @IsString()
  @IsOptional()
  uploadedBy?: string | null;
}

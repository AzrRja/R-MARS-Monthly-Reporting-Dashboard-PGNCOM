import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

/**
 * Body for multipart permit attachment upload.
 *
 * The file arrives via `@UploadedFile()` (field name `file`); only the owning
 * report id is accepted in the body. All other fields (fileName, mimeType,
 * fileSize, objectKey) are derived server-side from the uploaded bytes and MUST
 * NOT be client-supplied. `whitelist + forbidNonWhitelisted` in main.ts rejects
 * any extra field, blocking arbitrary objectKey / fileName injection.
 */
export class UploadPermitAttachmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  reportId!: string;
}

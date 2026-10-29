import { IsString, IsOptional, IsIn, MaxLength, Matches } from 'class-validator';

const VALID_CONDITIONS = ['BELUM_DIPERIKSA', 'BAIK', 'KURANG_BAIK', 'MAINTENANCE', 'SEDANG_DIPERBAIKI'];

export class UpdateDeviceDto {
  @IsString() @IsOptional()
  aliasRaw?: string;

  @IsString() @IsOptional()
  location?: string;

  @IsString() @IsOptional()
  radioType?: string;

  @IsString() @IsOptional()
  serialNumber?: string;

  @IsString() @IsOptional()
  subscribeNumber?: string;

  @IsString() @IsOptional()
  gsmNumber?: string | null;

  @IsString() @IsOptional()
  imei1?: string | null;

  @IsString() @IsOptional()
  imei2?: string | null;

  @IsString() @IsOptional() @MaxLength(4000)
  maintenanceNotes?: string | null;
}

export class ConditionUpdateDto {
  @IsString() @IsIn(VALID_CONDITIONS)
  condition!: string;

  @IsString() @IsOptional() @MaxLength(2000)
  note?: string | null;
}

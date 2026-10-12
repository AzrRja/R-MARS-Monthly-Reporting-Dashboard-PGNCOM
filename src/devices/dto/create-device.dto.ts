import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class CreateDeviceDto {
  @IsString()
  @IsNotEmpty()
  aliasRaw!: string;

  @IsString()
  @IsOptional()
  aliasNormalized?: string | null;

  @IsString()
  @IsNotEmpty()
  location!: string;

  @IsString()
  @IsNotEmpty()
  radioType!: string;

  @IsString()
  @IsNotEmpty()
  serialNumber!: string;

  @IsString()
  @IsNotEmpty()
  subscribeNumber!: string;

  @IsString()
  @IsOptional()
  gsmNumber?: string | null;

  @IsString()
  @IsOptional()
  imei1?: string | null;

  @IsString()
  @IsOptional()
  imei2?: string | null;
}

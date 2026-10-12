import { IsString, MinLength, MaxLength, IsIn, IsOptional, IsEmail } from 'class-validator';
export class LoginDto {
  @IsString() @MinLength(3) @MaxLength(64)
  username!: string;
  @IsString() @MinLength(6) @MaxLength(128)
  password!: string;
}
export class CreateUserDto {
  @IsString() @MinLength(3) @MaxLength(64)
  username!: string;
  @IsString() @MinLength(6) @MaxLength(128)
  password!: string;
  @IsString() @IsIn(['ADMIN', 'PIC', 'VIEWER'])
  role!: string;
  @IsOptional() @IsEmail() @MaxLength(128)
  email?: string;
}

import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateBy } from 'class-validator';

export const AUDIT_TAKE_DEFAULT = 50;
export const AUDIT_TAKE_MAX = 200;
export const AUDIT_SKIP_DEFAULT = 0;

const MAX_FILTER_VALUE_LENGTH = 128;
const MAX_DATE_VALUE_LENGTH = 64;

// Date validation intentionally uses JavaScript Date parsing rather than a
// calendar-shape check: values that produce an Invalid Date are rejected, while
// calendar rollover values such as 2026-02-30 retain the legacy behavior and
// normalize to March 2, 2026. This is kept for backward compatibility with the
// previous unvalidated `new Date(query.from)` filter semantics.
function isParsableDateString(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  if (value.trim().length === 0) return false;
  return !Number.isNaN(Date.parse(value));
}

function IsDateStringValue(validationOptions?: any) {
  return ValidateBy(
    {
      name: 'isDateStringValue',
      validator: {
        validate: (value: any) => isParsableDateString(value),
        defaultMessage: () => '$property must be a parsable date string',
      },
    },
    validationOptions,
  );
}

function toStrictNumber({ value }: { value: unknown }): unknown {
  if (typeof value !== 'string') return value;
  if (value.trim() === '') return NaN;
  return Number(value.trim());
}

export class AuditLogQueryDto {
  @IsString()
  @IsOptional()
  @MaxLength(MAX_FILTER_VALUE_LENGTH)
  actorUserId?: string;

  @IsString()
  @IsOptional()
  @MaxLength(MAX_FILTER_VALUE_LENGTH)
  action?: string;

  @IsString()
  @IsOptional()
  @MaxLength(MAX_FILTER_VALUE_LENGTH)
  entityType?: string;

  @IsString()
  @IsOptional()
  @MaxLength(MAX_FILTER_VALUE_LENGTH)
  entityId?: string;

  @IsString()
  @IsOptional()
  @MaxLength(MAX_DATE_VALUE_LENGTH)
  @IsDateStringValue()
  from?: string;

  @IsString()
  @IsOptional()
  @MaxLength(MAX_DATE_VALUE_LENGTH)
  @IsDateStringValue()
  to?: string;

  @IsOptional()
  @Transform(toStrictNumber)
  @IsInt({ message: 'take must be an integer' })
  @Min(1, { message: 'take must be at least 1' })
  @Max(AUDIT_TAKE_MAX, { message: `take must not exceed ${AUDIT_TAKE_MAX}` })
  take?: number;

  @IsOptional()
  @Transform(toStrictNumber)
  @IsInt({ message: 'skip must be an integer' })
  @Min(0, { message: 'skip must not be negative' })
  skip?: number;
}

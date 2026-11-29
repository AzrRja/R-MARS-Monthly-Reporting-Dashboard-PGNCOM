import { IsString, IsNotEmpty, IsOptional, IsIn, MaxLength, Matches, ValidateBy, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

const NUMERIC_RE = /^(\d+(\.\d+)?|\.\d+)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export class ScheduleEntryDto {
  @IsString() @IsOptional()
  reportDeviceId?: string;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'plannedCurrent must be YYYY-MM-DD' })
  plannedCurrent?: string | null;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'realizedCurrent must be YYYY-MM-DD' })
  realizedCurrent?: string | null;
  @IsOptional() @IsString() @MaxLength(4000)
  description?: string | null;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'plannedNext must be YYYY-MM-DD' })
  plannedNext?: string | null;
}

const HMS_RE = /^(\d+):([0-5]\d):([0-5]\d)$/;
const SECONDS_RE = /^\d+$/;

function IsWholeSeconds(validationOptions?: any) {
  return ValidateBy(
    {
      name: 'isWholeSeconds',
      validator: {
        validate: (value: any) => {
          if (value === null || value === undefined || value === '') return true;
          if (typeof value === 'number') return Number.isInteger(value) && value >= 0;
          if (typeof value === 'string') return SECONDS_RE.test(value.trim());
          return false;
        },
        defaultMessage: () => 'durationSeconds must be whole seconds >= 0',
      },
    },
    validationOptions,
  );
}

function IsWholeMinutes(validationOptions?: any) {
  return ValidateBy(
    {
      name: 'isWholeMinutes',
      validator: {
        validate: (value: any) => {
          if (value === null || value === undefined || value === '') return true;
          if (typeof value === 'number') return Number.isInteger(value) && value >= 0;
          if (typeof value === 'string') return SECONDS_RE.test(value.trim());
          return false;
        },
        defaultMessage: () => 'durationMinutes must be whole minutes >= 0',
      },
    },
    validationOptions,
  );
}

export class CallDurationDto {
  @IsString() @IsOptional()
  reportDeviceId?: string;
  @IsOptional() @Matches(HMS_RE, { message: 'duration must be HH:MM:SS' })
  duration?: string | null; // HH:MM:SS — primary input
  @IsOptional() @IsWholeSeconds()
  durationSeconds?: string | number | null; // canonical total seconds
  @IsOptional() @Matches(HMS_RE, { message: 'rawDuration must be HH:MM:SS' })
  rawDuration?: string | null; // legacy alias, kept for backwards compat
  @IsOptional() @IsWholeMinutes()
  durationMinutes?: string | number | null; // legacy, kept for backwards compat
  @IsOptional() @IsString() @MaxLength(500)
  note?: string | null;
}

export class DeviceManagementDto {
  @IsString() @IsOptional()
  reportDeviceId?: string;
  @IsOptional() @Matches(DATE_RE, { message: 'lastCheckedRaw must be YYYY-MM-DD' })
  lastCheckedRaw?: string | null;
  // T.7 numeric fields: digits with optional decimals, never free text.
  // Comparators: '<' | '>' only. Quota flag: '<' | '>' | 'O' | 'N' only.
  @IsOptional() @Matches(NUMERIC_RE, { message: 'batteryLevelRaw must be numeric (0-100)' }) @MaxLength(64)
  batteryLevelRaw?: string | null;
  @IsOptional() @Matches(NUMERIC_RE, { message: 'wifiCurrentRaw must be numeric (>= 0)' }) @MaxLength(64)
  wifiCurrentRaw?: string | null;
  @IsOptional() @Matches(NUMERIC_RE, { message: 'wifiPrevRaw must be numeric (>= 0)' }) @MaxLength(64)
  wifiPrevRaw?: string | null;
  @IsOptional() @IsIn(['<', '>'], { message: 'wifiComparisonRaw must be < or >' })
  wifiComparisonRaw?: string | null;
  @IsOptional() @Matches(NUMERIC_RE, { message: 'gsmCurrentRaw must be numeric (>= 0)' }) @MaxLength(64)
  gsmCurrentRaw?: string | null;
  @IsOptional() @Matches(NUMERIC_RE, { message: 'gsmPrevRaw must be numeric (>= 0)' }) @MaxLength(64)
  gsmPrevRaw?: string | null;
  @IsOptional() @IsIn(['<', '>'], { message: 'gsmComparisonRaw must be < or >' })
  gsmComparisonRaw?: string | null;
  @IsOptional() @IsIn(['<', '>', 'O', 'N'], { message: 'gsm80PctRaw must be <, >, O, or N' })
  gsm80PctRaw?: string | null;
}

export class InspectionDto {
  @IsString() @IsOptional()
  reportDeviceId?: string;
  @IsString() @IsIn(['OS', 'APP', 'CAMERA', 'LCD', 'NETWORK', 'CHARGE', 'MODULATION'])
  parameterCode!: string;
  @IsOptional() @IsIn(['O', 'N'])
  status?: string | null;
  @IsOptional() @IsString() @MaxLength(2000)
  findingNote?: string | null;
}

export class CorrectiveDto {
  @IsOptional() @IsString()
  reportDeviceId?: string | null;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'entryDate must be YYYY-MM-DD' })
  entryDate?: string | null;
  @IsOptional() @IsString() @MaxLength(200)
  aliasText?: string | null;
  @IsOptional() @IsString() @MaxLength(200)
  locationText?: string | null;
  @IsOptional() @IsString() @MaxLength(4000)
  anomaly?: string | null;
  @IsOptional() @IsString() @MaxLength(4000)
  solution?: string | null;
  @IsOptional() @IsString() @MaxLength(64)
  status?: string | null;
}

export class ScheduleLinkDto {
  @IsOptional() @IsString() @MaxLength(2048)
  url?: string | null;
  @IsOptional() @IsString() @MaxLength(256)
  displayName?: string | null;
}

export class BatchManagementItemDto {
  @IsString()
  @IsNotEmpty()
  reportDeviceId!: string;

  @ValidateNested()
  @Type(() => DeviceManagementDto)
  data!: DeviceManagementDto;
}

export class BatchDeviceManagementDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BatchManagementItemDto)
  items!: BatchManagementItemDto[];
}

export class BatchInspectionItemDto {
  @IsString()
  @IsNotEmpty()
  reportDeviceId!: string;

  @IsString()
  @IsIn(['OS', 'APP', 'CAMERA', 'LCD', 'NETWORK', 'CHARGE', 'MODULATION'])
  parameterCode!: string;

  @IsOptional()
  @IsIn(['O', 'N'])
  status?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  findingNote?: string | null;
}

export class BatchInspectionDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BatchInspectionItemDto)
  items!: BatchInspectionItemDto[];
}

export class SectionNoteDto {
  @IsOptional()
  @IsString()
  sectionKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  note?: string | null;

  @IsOptional()
  notes?: Record<string, string>;
}


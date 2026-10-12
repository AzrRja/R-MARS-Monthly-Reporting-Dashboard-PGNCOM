import { Module } from '@nestjs/common';
import { ImportsService } from './imports.service';
import { ImportsController } from './imports.controller';
import { DeviceImportService } from './device-import.service';
import { ConflictResolutionService } from './conflict-resolution.service';
import { AuditModule } from '../audit/audit.module';

@Module({ imports: [AuditModule], providers: [ImportsService, DeviceImportService, ConflictResolutionService], controllers: [ImportsController], exports: [ImportsService, DeviceImportService, ConflictResolutionService] })
export class ImportsModule {}

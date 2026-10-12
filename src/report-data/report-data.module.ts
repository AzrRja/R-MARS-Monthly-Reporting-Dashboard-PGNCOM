import { Module } from '@nestjs/common';
import { ReportDataService } from './report-data.service';
import { ReportDataController } from './report-data.controller';
import { ReportEvidenceController } from './report-evidence.controller';
import { AuditModule } from '../audit/audit.module';
import { StorageModule } from '../storage/storage.module';

@Module({ imports: [AuditModule, StorageModule], providers: [ReportDataService], controllers: [ReportDataController, ReportEvidenceController], exports: [ReportDataService] })
export class ReportDataModule {}

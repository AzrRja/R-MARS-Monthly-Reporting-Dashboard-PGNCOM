import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { ReportsModule } from './reports/reports.module';
import { DevicesModule } from './devices/devices.module';
import { ImportsModule } from './imports/imports.module';
import { AttachmentsModule } from './attachments/attachments.module';
import { ReportFilesModule } from './report-files/report-files.module';
import { ReportAssemblyModule } from './report-assembly/report-assembly.module';
import { ReportGeneratorModule } from './report-generator/report-generator.module';
import { AuthModule } from './auth/auth.module';
import { AuditModule } from './audit/audit.module';
import { StorageModule } from './storage/storage.module';
import { ReportDataModule } from './report-data/report-data.module';
import { AreasModule } from './areas/areas.module';
import { HealthController } from './health.controller';
import { THROTTLE_GLOBAL_LIMIT, THROTTLE_TTL } from './common/throttle.config';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: THROTTLE_TTL,
        limit: THROTTLE_GLOBAL_LIMIT,
      },
    ]),
    PrismaModule,
    AuthModule,
    AuditModule,
    StorageModule,
    ReportsModule,
    DevicesModule,
    ImportsModule,
    AttachmentsModule,
    ReportFilesModule,
    ReportAssemblyModule,
    ReportGeneratorModule,
    ReportDataModule,
    AreasModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}

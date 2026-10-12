import { Module } from '@nestjs/common';
import { ReportFilesService } from './report-files.service';
import { ReportFilesController } from './report-files.controller';

@Module({ providers: [ReportFilesService], controllers: [ReportFilesController], exports: [ReportFilesService] })
export class ReportFilesModule {}

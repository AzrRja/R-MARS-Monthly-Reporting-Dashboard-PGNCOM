import { Module } from '@nestjs/common';
import { ReportFilesService } from './report-files.service';
import { ReportFilesController } from './report-files.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({ imports: [PrismaModule], providers: [ReportFilesService], controllers: [ReportFilesController], exports: [ReportFilesService] })
export class ReportFilesModule {}

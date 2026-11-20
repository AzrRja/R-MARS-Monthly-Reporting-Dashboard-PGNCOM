import { Module } from '@nestjs/common';
import { ReportAssemblyService } from './report-assembly.service';
import { ReportAssemblyController } from './report-assembly.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({ imports: [PrismaModule], providers: [ReportAssemblyService], controllers: [ReportAssemblyController], exports: [ReportAssemblyService] })
export class ReportAssemblyModule {}

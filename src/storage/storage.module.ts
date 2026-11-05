import { Module } from '@nestjs/common';
import { LocalFileStorage } from './file-storage';
import { StorageReconciliationService } from './storage-reconciliation.service';
import { StorageReconciliationController } from './storage-reconciliation.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  providers: [{ provide: 'FILE_STORAGE', useClass: LocalFileStorage }, LocalFileStorage, StorageReconciliationService],
  controllers: [StorageReconciliationController],
  exports: ['FILE_STORAGE', LocalFileStorage, StorageReconciliationService],
})
export class StorageModule {}

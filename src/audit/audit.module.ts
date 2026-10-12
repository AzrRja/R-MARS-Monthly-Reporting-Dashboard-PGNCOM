import { Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { AuditController } from './audit.controller';
import { MemoryPreviewStore } from './preview-store';

@Module({
  providers: [AuditService, MemoryPreviewStore],
  controllers: [AuditController],
  exports: [AuditService, MemoryPreviewStore],
})
export class AuditModule {}

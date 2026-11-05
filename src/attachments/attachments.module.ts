import { Module } from '@nestjs/common';
import { AttachmentsService } from './attachments.service';
import { AttachmentsController } from './attachments.controller';
import { StorageModule } from '../storage/storage.module';
import { PrismaModule } from '../prisma/prisma.module';

@Module({ imports: [StorageModule, PrismaModule], providers: [AttachmentsService], controllers: [AttachmentsController], exports: [AttachmentsService] })
export class AttachmentsModule {}

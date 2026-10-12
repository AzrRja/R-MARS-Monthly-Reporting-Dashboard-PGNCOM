import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePermitAttachmentDto } from './dto/create-attachment.dto';

@Injectable()
export class AttachmentsService {
  constructor(private readonly prisma: PrismaService) {}
  createPermit(dto: CreatePermitAttachmentDto) {
    return this.prisma.permitAttachment.create({ data: { reportId: dto.reportId, fileName: dto.fileName, objectKey: dto.objectKey, mimeType: dto.mimeType, fileSize: dto.fileSize ?? null, uploadedBy: dto.uploadedBy ?? null } });
  }
  findByReport(reportId: string) { return this.prisma.permitAttachment.findMany({ where: { reportId }, orderBy: { createdAt: 'desc' } }); }
  remove(id: string) { return this.prisma.permitAttachment.delete({ where: { id } }); }
}

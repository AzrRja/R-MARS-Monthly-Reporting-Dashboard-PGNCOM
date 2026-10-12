import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { AttachmentsService } from './attachments.service';
import { CreatePermitAttachmentDto } from './dto/create-attachment.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('attachments')
export class AttachmentsController {
  constructor(private readonly svc: AttachmentsService) {}
  @Post('permit') @Roles('ADMIN') createPermit(@Body() dto: CreatePermitAttachmentDto) { return this.svc.createPermit(dto); }
  @Get('permit') @Roles('ADMIN', 'PIC', 'VIEWER') findByReport(@Query('reportId') reportId: string) { return this.svc.findByReport(reportId); }
  @Delete('permit/:id') @Roles('ADMIN') remove(@Param('id') id: string) { return this.svc.remove(id); }
}

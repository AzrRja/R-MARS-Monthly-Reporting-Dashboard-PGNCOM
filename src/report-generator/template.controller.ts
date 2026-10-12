import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { DocxTemplateService } from './docx-template.service';
import { resolveActiveTemplate } from './template-registry';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('templates')
export class TemplateController {
  constructor(private readonly tpl: DocxTemplateService) {}

  @Get('active')
  @Roles('ADMIN', 'PIC', 'VIEWER')
  active() {
    return resolveActiveTemplate(this.tpl);
  }
}

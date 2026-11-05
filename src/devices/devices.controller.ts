import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { DevicesService } from './devices.service';
import { CreateDeviceDto } from './dto/create-device.dto';
import { UpdateDeviceDto, ConditionUpdateDto } from './dto/update-device.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AreaGuard } from './area.guard';

@UseGuards(JwtAuthGuard, RolesGuard, AreaGuard)
@Controller('devices')
export class DevicesController {
  constructor(private readonly svc: DevicesService) {}

  @Post() @Roles('ADMIN', 'PIC')
  create(@Body() dto: CreateDeviceDto, @Req() req: any) { return this.svc.create(dto, req.user); }

  @Get() @Roles('ADMIN', 'PIC', 'VIEWER')
  findAll(@Req() req: any, @Query('search') search?: string) {
    return this.svc.findAll(req.user, search);
  }

  @Get(':id') @Roles('ADMIN', 'PIC', 'VIEWER')
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.svc.findOne(id, req.user);
  }

  @Patch(':id') @Roles('ADMIN', 'PIC')
  update(@Param('id') id: string, @Body() dto: UpdateDeviceDto, @Req() req: any) {
    return this.svc.update(id, dto, req.user);
  }

  @Patch(':id/condition') @Roles('ADMIN', 'PIC')
  updateCondition(@Param('id') id: string, @Body() dto: ConditionUpdateDto, @Req() req: any) {
    return this.svc.updateCondition(id, dto, req.user);
  }

  @Get(':id/condition-history') @Roles('ADMIN', 'PIC', 'VIEWER')
  getConditionHistory(@Param('id') id: string, @Req() req: any) {
    return this.svc.getConditionHistory(id, req.user);
  }

  @Delete(':id') @Roles('ADMIN')
  remove(@Param('id') id: string, @Req() req: any) {
    return this.svc.remove(id, req.user);
  }
}

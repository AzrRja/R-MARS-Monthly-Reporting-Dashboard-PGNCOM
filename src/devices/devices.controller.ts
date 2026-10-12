import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { DevicesService } from './devices.service';
import { CreateDeviceDto } from './dto/create-device.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('devices')
export class DevicesController {
  constructor(private readonly svc: DevicesService) {}
  @Post() @Roles('ADMIN') create(@Body() dto: CreateDeviceDto) { return this.svc.create(dto); }
  @Get() @Roles('ADMIN', 'PIC', 'VIEWER') findAll() { return this.svc.findAll(); }
  @Get(':id') @Roles('ADMIN', 'PIC', 'VIEWER') findOne(@Param('id') id: string) { return this.svc.findOne(id); }
  @Patch(':id') @Roles('ADMIN') update(@Param('id') id: string, @Body() dto: Partial<CreateDeviceDto>) { return this.svc.update(id, dto); }
  @Delete(':id') @Roles('ADMIN') remove(@Param('id') id: string) { return this.svc.remove(id); }
}

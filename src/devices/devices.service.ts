import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDeviceDto } from './dto/create-device.dto';

@Injectable()
export class DevicesService {
  constructor(private readonly prisma: PrismaService) {}
  create(dto: CreateDeviceDto) {
    return this.prisma.device.create({
      data: {
        aliasRaw: dto.aliasRaw,
        aliasNormalized: dto.aliasNormalized ?? dto.aliasRaw.trim().replace(/\s+/g, ' '),
        location: dto.location,
        radioType: dto.radioType,
        serialNumber: dto.serialNumber,
        subscribeNumber: dto.subscribeNumber,
        gsmNumber: dto.gsmNumber ?? null,
        imei1: dto.imei1 ?? null,
        imei2: dto.imei2 ?? null,
      },
    });
  }
  findAll() { return this.prisma.device.findMany({ orderBy: { createdAt: 'asc' } }); }
  findOne(id: string) { return this.prisma.device.findUnique({ where: { id } }); }
  update(id: string, dto: Partial<CreateDeviceDto>) {
    return this.prisma.device.update({ where: { id }, data: {
      ...(dto.aliasRaw !== undefined && { aliasRaw: dto.aliasRaw }),
      ...(dto.aliasNormalized !== undefined && { aliasNormalized: dto.aliasNormalized }),
      ...(dto.location !== undefined && { location: dto.location }),
      ...(dto.radioType !== undefined && { radioType: dto.radioType }),
      ...(dto.serialNumber !== undefined && { serialNumber: dto.serialNumber }),
      ...(dto.subscribeNumber !== undefined && { subscribeNumber: dto.subscribeNumber }),
      ...(dto.gsmNumber !== undefined && { gsmNumber: dto.gsmNumber }),
      ...(dto.imei1 !== undefined && { imei1: dto.imei1 }),
      ...(dto.imei2 !== undefined && { imei2: dto.imei2 }),
    }});
  }
  remove(id: string) { return this.prisma.device.delete({ where: { id } }); }
}

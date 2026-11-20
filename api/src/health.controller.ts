import { Controller, Get, HttpException } from '@nestjs/common';
import { Public } from './auth/public.decorator';
import { PrismaService } from './prisma/prisma.service';

@Public()
@Controller()
export class HealthController {
  constructor(private readonly prisma?: PrismaService) {}

  @Get('health')
  check() {
    return { ok: true, service: 'r-mars', time: new Date().toISOString() };
  }

  @Get('ready')
  async ready() {
    try {
      if (this.prisma) await this.prisma.$queryRaw`SELECT 1`;
      return { ok: true, service: 'r-mars', database: 'up', time: new Date().toISOString() };
    } catch {
      throw new HttpException({ code: 'NOT_READY', message: 'database unavailable' }, 503);
    }
  }
}

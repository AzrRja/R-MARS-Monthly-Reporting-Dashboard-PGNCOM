import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AreasService {
  constructor(private readonly prisma: PrismaService) {}

  findActive() {
    return this.prisma.area.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, code: true, name: true, region: true },
    });
  }

  async requireActive(code: string) {
    const area = await this.prisma.area.findFirst({ where: { code, isActive: true } });
    return area;
  }
}

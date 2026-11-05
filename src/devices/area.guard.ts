import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export const AREA_REGISTRY: Record<string, { code: string; prefixes: string[] }> = {
  lampung:     { code: 'LAMPUNG',    prefixes: ['LAMP_'] },
  medan:       { code: 'MEDAN',      prefixes: ['MDN_'] },
  batam:       { code: 'BATAM',      prefixes: ['BTM_'] },
  dumai:       { code: 'DUMAI',      prefixes: ['DUM_'] },
  palembang:   { code: 'PALEMBANG',  prefixes: ['PLM_'] },
};

export function locationToAreaCode(location: string): string | null {
  return AREA_REGISTRY[location.trim().toLowerCase()]?.code ?? null;
}

export function areaPrefixes(areaCode: string): string[] {
  for (const entry of Object.values(AREA_REGISTRY)) {
    if (entry.code === areaCode) return entry.prefixes;
  }
  return [];
}

/**
 * Case-insensitive prefix match against a device alias.
 * Shared by snapshot filtering and any other alias-based area resolution so
 * normalization logic lives in one place.
 */
export function aliasMatchesAreaPrefix(aliasRaw: string, prefixes: string[]): boolean {
  const upper = String(aliasRaw || '').toUpperCase();
  return prefixes.some(p => upper.includes(p.toUpperCase()));
}

@Injectable()
export class AreaGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const user = req.user;
    if (!user) throw new ForbiddenException('Not authenticated');
    if (user.role === 'ADMIN') return true;

    const areas = await this.prisma.userArea.findMany({
      where: { userId: user.userId },
      select: { areaCode: true },
    });
    user.allowedAreas = areas.map(a => a.areaCode);
    return true;
  }
}

export function assertAreaAccess(user: { role: string; allowedAreas?: string[] }, location: string): void {
  if (user.role === 'ADMIN') return;
  const code = locationToAreaCode(location);
  if (!code || !user.allowedAreas?.includes(code)) {
    throw new ForbiddenException({ code: 'AREA_ACCESS_DENIED', message: `No access to area: ${location}` });
  }
}

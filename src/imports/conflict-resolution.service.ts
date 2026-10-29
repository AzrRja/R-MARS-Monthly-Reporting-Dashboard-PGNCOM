import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthActor, CONFLICT_RESOLUTIONS, ConflictResolutionName } from '../audit/audit-actions';
import { locationToAreaCode } from '../devices/area.guard';

export type ResolveInput = {
  importId: string | null;
  conflictId: string;
  resolution: ConflictResolutionName;
  actor: AuthActor;
  allowedAreas?: string[];
  ipAddress?: string;
  userAgent?: string;
};

const MASTER_FIELD: Record<string, { deviceKey: string; nullable: boolean }> = {
  ALIAS_CHANGED: { deviceKey: 'aliasRaw', nullable: false },
  LOCATION_CHANGED: { deviceKey: 'location', nullable: false },
  RADIO_TYPE_CHANGED: { deviceKey: 'radioType', nullable: false },
  SERIAL_CHANGED: { deviceKey: 'serialNumber', nullable: false },
  GSM_CHANGED: { deviceKey: 'gsmNumber', nullable: true },
  IMEI1_CHANGED: { deviceKey: 'imei1', nullable: true },
  IMEI2_CHANGED: { deviceKey: 'imei2', nullable: true },
};

function normalizeAlias(raw: string): string {
  return raw.replace(/^\s+|\s+$/g, '').replace(/\s+/g, ' ');
}

function codeOf(fieldName: string): string | null {
  const m = /^MASTER_DATA_CONFLICT:([A-Z0-9_]+)$/.exec(fieldName);
  return m ? m[1] : null;
}

function subscribeOf(normalizedMatch: string | null): string | null {
  const m = /^sub:(\d{7})\|line:\d+$/.exec(normalizedMatch ?? '');
  return m ? m[1] : null;
}

@Injectable()
export class ConflictResolutionService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async resolve(input: ResolveInput) {
    const { importId, conflictId, resolution, actor } = input;
    if (!Object.values(CONFLICT_RESOLUTIONS).includes(resolution)) {
      throw new BadRequestException({ code: 'RESOLUTION_INVALID', message: `resolution must be one of ${Object.values(CONFLICT_RESOLUTIONS).join(', ')}` });
    }
    return this.prisma.$transaction(async (tx) => {
      const conflict = await tx.conflictRecord.findUnique({ where: { id: conflictId } });
      if (!conflict) throw new BadRequestException({ code: 'CONFLICT_NOT_FOUND', message: 'conflict not found' });
      if (importId && conflict.importLogId !== importId) {
        throw new BadRequestException({ code: 'CONFLICT_SCOPE_MISMATCH', message: 'conflict does not belong to this import' });
      }
      if (conflict.resolution !== 'UNRESOLVED') {
        throw new ConflictException({ code: 'CONFLICT_ALREADY_RESOLVED', message: `conflict already ${conflict.resolution}` });
      }

      const code = codeOf(conflict.fieldName);
      const now = new Date();

      if (resolution === CONFLICT_RESOLUTIONS.ACCEPT_SOURCE) {
        if (!code || !MASTER_FIELD[code]) {
          throw new BadRequestException({
            code: 'RESOLUTION_NOT_ALLOWED',
            message: 'ACCEPT_SOURCE is only allowed for MASTER_DATA_CONFLICT field changes, never for file/source errors or domain ambiguity',
          });
        }
        const sub = subscribeOf(conflict.normalizedMatch);
        if (!sub) throw new BadRequestException({ code: 'RESOLUTION_NOT_ALLOWED', message: 'ACCEPT_SOURCE requires a subscribe-anchored master conflict' });
        const device = await tx.device.findFirst({ where: { subscribeNumber: sub } });
        if (!device) throw new BadRequestException({ code: 'DEVICE_NOT_FOUND', message: 'master device no longer exists' });
        if (actor.role !== 'ADMIN' && input.allowedAreas) {
          const deviceArea = locationToAreaCode(device.location);
          if (!deviceArea || !input.allowedAreas.some(a => a.toUpperCase() === deviceArea.toUpperCase())) {
            throw new ForbiddenException({ code: 'AREA_ACCESS_DENIED', message: 'cannot resolve conflict for device outside your authorized areas' });
          }
        }
        const { deviceKey, nullable } = MASTER_FIELD[code];
        const current = (device as any)[deviceKey] as string | null;
        const curNorm = deviceKey === 'aliasRaw' ? normalizeAlias(String(current ?? '')) : current;
        const recorded = deviceKey === 'aliasRaw' ? normalizeAlias(String(conflict.existingValue ?? '')) : conflict.existingValue;
        if ((curNorm ?? null) !== (recorded ?? null)) {
          throw new ConflictException({ code: 'CONFLICT_STALE', message: 'master device changed since conflict was detected; re-preview required' });
        }
        let incoming: string | null = conflict.sourceValue;
        if (nullable && (!incoming || incoming.trim() === '')) incoming = null;
        if (!nullable) incoming = (incoming ?? '').trim();
        const before = { [deviceKey]: current };
        const data: Record<string, unknown> = { [deviceKey]: incoming };
        if (deviceKey === 'aliasRaw') data['aliasNormalized'] = normalizeAlias(String(incoming ?? ''));
        const afterDevice = await tx.device.update({ where: { id: device.id }, data });
        const after = { [deviceKey]: (afterDevice as any)[deviceKey] };
        const marked = await tx.conflictRecord.updateMany({
          where: { id: conflictId, resolution: 'UNRESOLVED' },
          data: {
            resolution: 'RESOLVED',
            resolutionType: resolution,
            resolvedBy: actor.userId,
            resolvedAt: now,
            decidedBy: actor.username ?? actor.userId,
            decidedAt: now,
            resolutionMeta: JSON.stringify({ before, after, deviceId: device.id, subscribeNumber: sub }),
          },
        });
        if (marked.count !== 1) throw new ConflictException({ code: 'CONFLICT_ALREADY_RESOLVED', message: 'conflict was resolved concurrently' });
        await tx.importLog.update({ where: { id: conflict.importLogId }, data: { updated: { increment: 1 } } });
        await this.audit.recordTx(tx, {
          actorUserId: actor.userId,
          actorRole: actor.role,
          action: 'CONFLICT_RESOLVED',
          entityType: 'ConflictRecord',
          entityId: conflictId,
          metadata: { importId: conflict.importLogId, conflictId, resolution, before, after, deviceId: device.id, subscribeNumber: sub, result: 'RESOLVED' },
          ipAddress: input.ipAddress,
          userAgent: input.userAgent,
        });
        return { conflictId, resolution, result: 'RESOLVED', before, after, deviceId: device.id };
      }

      const enumValue = resolution === CONFLICT_RESOLUTIONS.MARK_AS_REVIEWED ? 'REVIEWED' : 'RESOLVED';
      const marked = await tx.conflictRecord.updateMany({
        where: { id: conflictId, resolution: 'UNRESOLVED' },
        data: {
          resolution: enumValue as any,
          resolutionType: resolution,
          resolvedBy: actor.userId,
          resolvedAt: now,
          decidedBy: actor.username ?? actor.userId,
          decidedAt: now,
          resolutionMeta: JSON.stringify({ note: resolution === 'MARK_AS_REVIEWED' ? 'acknowledged without data change' : 'existing master preserved', deviceId: null }),
        },
      });
      if (marked.count !== 1) throw new ConflictException({ code: 'CONFLICT_ALREADY_RESOLVED', message: 'conflict was resolved concurrently' });
      await this.audit.recordTx(tx, {
        actorUserId: actor.userId,
        actorRole: actor.role,
        action: 'CONFLICT_RESOLVED',
        entityType: 'ConflictRecord',
        entityId: conflictId,
        metadata: { importId: conflict.importLogId, conflictId, resolution, result: enumValue },
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      });
      return { conflictId, resolution, result: enumValue, before: null, after: null, deviceId: null };
    });
  }
}

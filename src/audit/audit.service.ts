import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AUDIT_ACTIONS, AuditActionName } from './audit-actions';

export type AuditRecordInput = {
  actorUserId: string;
  actorRole: string;
  action: AuditActionName;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
};

const SECRET_PATTERNS = [/password/i, /passwd/i, /secret/i, /token/i, /jwt/i, /authorization/i, /cookie/i, /DATABASE_URL/i, /GOTENBERG/i];

function sanitizeMetadata(meta: Record<string, unknown> | undefined): string | null {
  if (!meta) return null;
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (SECRET_PATTERNS.some((p) => p.test(k))) continue;
    if (typeof v === 'string' && v.length > 2000) clean[k] = v.slice(0, 2000);
    else clean[k] = v;
  }
  return JSON.stringify(clean);
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  get actions() {
    return AUDIT_ACTIONS;
  }

  async record(input: AuditRecordInput) {
    return (this.prisma as any).auditLog.create({
      data: {
        actorUserId: input.actorUserId,
        actorRole: input.actorRole,
        action: input.action as any,
        entityType: input.entityType,
        entityId: input.entityId,
        metadata: sanitizeMetadata(input.metadata),
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      },
    });
  }

  async recordTx(tx: any, input: AuditRecordInput) {
    return tx.auditLog.create({
      data: {
        actorUserId: input.actorUserId,
        actorRole: input.actorRole,
        action: input.action as any,
        entityType: input.entityType,
        entityId: input.entityId,
        metadata: sanitizeMetadata(input.metadata),
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      },
    });
  }

  async list(query: { actorUserId?: string; action?: string; entityType?: string; entityId?: string; from?: string; to?: string; take?: number; skip?: number }) {
    const where: any = {};
    if (query.actorUserId) where.actorUserId = query.actorUserId;
    if (query.action) where.action = query.action as any;
    if (query.entityType) where.entityType = query.entityType;
    if (query.entityId) where.entityId = query.entityId;
    if (query.from || query.to) {
      where.createdAt = {};
      if (query.from) where.createdAt.gte = new Date(query.from);
      if (query.to) where.createdAt.lte = new Date(query.to);
    }
    const take = Math.min(Math.max(query.take ?? 50, 1), 200);
    const skip = Math.max(query.skip ?? 0, 0);
    const [items, total] = await Promise.all([
      (this.prisma as any).auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, take, skip }),
      (this.prisma as any).auditLog.count({ where }),
    ]);
    return { items, total, take, skip };
  }

  async findOne(id: string) {
    return (this.prisma as any).auditLog.findUnique({ where: { id } });
  }
}

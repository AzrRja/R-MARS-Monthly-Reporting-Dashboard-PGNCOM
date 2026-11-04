import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { AUDIT_ACTIONS, AuditActionName } from './audit-actions';
import { AUDIT_SKIP_DEFAULT, AUDIT_TAKE_DEFAULT, AUDIT_TAKE_MAX } from './dto/audit-log-query.dto';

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

type UserContext = { role: string; allowedAreas?: string[] } | undefined;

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

  private isAdmin(user: UserContext): boolean {
    return user?.role === 'ADMIN';
  }

  private getAllowedAreas(user: UserContext): string[] {
    if (!user || this.isAdmin(user)) return [];
    return (user.allowedAreas ?? []).map(a => a.toUpperCase());
  }

  private async resolveEntityArea(entityType: string, entityId: string): Promise<string | null> {
    try {
      if (entityType === 'Report') {
        const r = await (this.prisma as any).report.findUnique({ where: { id: entityId }, select: { area: true } });
        return r?.area ?? null;
      }
      if (entityType === 'ImportLog' || entityType === 'ImportPreview') {
        const il = await (this.prisma as any).importLog.findUnique({ where: { id: entityId }, select: { reportId: true } });
        if (!il?.reportId) return null;
        const r = await (this.prisma as any).report.findUnique({ where: { id: il.reportId }, select: { area: true } });
        return r?.area ?? null;
      }
      if (entityType === 'ConflictRecord') {
        const cr = await (this.prisma as any).conflictRecord.findUnique({ where: { id: entityId }, select: { importLogId: true } });
        if (!cr?.importLogId) return null;
        const il = await (this.prisma as any).importLog.findUnique({ where: { id: cr.importLogId }, select: { reportId: true } });
        if (!il?.reportId) return null;
        const r = await (this.prisma as any).report.findUnique({ where: { id: il.reportId }, select: { area: true } });
        return r?.area ?? null;
      }
      if (entityType === 'ReportEvidence') {
        const re = await (this.prisma as any).reportEvidence.findUnique({ where: { id: entityId }, select: { reportId: true } });
        if (!re?.reportId) return null;
        const r = await (this.prisma as any).report.findUnique({ where: { id: re.reportId }, select: { area: true } });
        return r?.area ?? null;
      }
    } catch {
      return null;
    }
    return null;
  }

  private parseFilterDate(value: string, field: 'from' | 'to'): Date {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException(`${field} must be a valid date`);
    }
    return parsed;
  }

  private resolvePagination(take: number | undefined, skip: number | undefined): { take: number; skip: number } {
    const resolvedTake = take ?? AUDIT_TAKE_DEFAULT;
    const resolvedSkip = skip ?? AUDIT_SKIP_DEFAULT;
    if (!Number.isInteger(resolvedTake) || resolvedTake < 1) {
      throw new BadRequestException('take must be an integer of at least 1');
    }
    if (!Number.isInteger(resolvedSkip) || resolvedSkip < 0) {
      throw new BadRequestException('skip must be a non-negative integer');
    }
    return { take: Math.min(resolvedTake, AUDIT_TAKE_MAX), skip: resolvedSkip };
  }

  private buildFilterWhere(query: { actorUserId?: string; action?: string; entityType?: string; entityId?: string; from?: string; to?: string }): Prisma.Sql {
    const conditions: Prisma.Sql[] = [Prisma.sql`1=1`];
    if (query.actorUserId) conditions.push(Prisma.sql`al.actor_user_id = ${query.actorUserId}`);
    if (query.action) conditions.push(Prisma.sql`al.action = ${query.action}`);
    if (query.entityType) conditions.push(Prisma.sql`al.entity_type = ${query.entityType}`);
    if (query.entityId) conditions.push(Prisma.sql`al.entity_id = ${query.entityId}`);
    if (query.from) conditions.push(Prisma.sql`al.created_at >= ${this.parseFilterDate(query.from, 'from')}`);
    if (query.to) conditions.push(Prisma.sql`al.created_at <= ${this.parseFilterDate(query.to, 'to')}`);
    return Prisma.join(conditions, ' AND ');
  }

  private buildAreaFilterSql(allowedAreas: string[]): Prisma.Sql {
    const areas = Prisma.join(allowedAreas.map(a => Prisma.sql`${a}`));
    return Prisma.sql`
      UPPER(COALESCE(
        CASE WHEN al.entity_type = 'Report' THEN (SELECT r.area FROM reports r WHERE r.id = al.entity_id) END,
        CASE WHEN al.entity_type IN ('ImportLog', 'ImportPreview') THEN (SELECT r2.area FROM import_logs il JOIN reports r2 ON r2.id = il.report_id WHERE il.id = al.entity_id) END,
        CASE WHEN al.entity_type = 'ConflictRecord' THEN (SELECT r3.area FROM conflict_records cr JOIN import_logs il2 ON il2.id = cr.import_log_id JOIN reports r3 ON r3.id = il2.report_id WHERE cr.id = al.entity_id) END,
        CASE WHEN al.entity_type = 'ReportEvidence' THEN (SELECT r4.area FROM report_evidences re JOIN reports r4 ON r4.id = re.report_id WHERE re.id = al.entity_id) END
      )) IN (${areas})
    `;
  }

  async list(query: { actorUserId?: string; action?: string; entityType?: string; entityId?: string; from?: string; to?: string; take?: number; skip?: number }, user?: UserContext) {
    const baseWhere = this.buildFilterWhere(query);
    const { take, skip } = this.resolvePagination(query.take, query.skip);

    if (this.isAdmin(user)) {
      const [items, totalResult] = await Promise.all([
        this.prisma.$queryRaw<any[]>`
          SELECT al.id, al.actor_user_id AS "actorUserId", al.actor_role AS "actorRole",
                 al.action, al.entity_type AS "entityType", al.entity_id AS "entityId",
                 al.metadata, al.ip_address AS "ipAddress", al.user_agent AS "userAgent",
                 al.created_at AS "createdAt"
          FROM audit_logs al
          WHERE ${baseWhere}
          ORDER BY al.created_at DESC
          LIMIT ${take} OFFSET ${skip}
        `,
        this.prisma.$queryRaw<any[]>`
          SELECT COUNT(*)::int AS count
          FROM audit_logs al
          WHERE ${baseWhere}
        `,
      ]);
      return { items, total: totalResult[0]?.count ?? 0, take, skip };
    }

    const allowed = this.getAllowedAreas(user);
    if (allowed.length === 0) {
      return { items: [], total: 0, take, skip };
    }

    const areaFilter = this.buildAreaFilterSql(allowed);

    const [items, totalResult] = await Promise.all([
      this.prisma.$queryRaw<any[]>`
        SELECT al.id, al.actor_user_id AS "actorUserId", al.actor_role AS "actorRole",
               al.action, al.entity_type AS "entityType", al.entity_id AS "entityId",
               al.metadata, al.ip_address AS "ipAddress", al.user_agent AS "userAgent",
               al.created_at AS "createdAt"
        FROM audit_logs al
        WHERE ${baseWhere} AND ${areaFilter}
        ORDER BY al.created_at DESC
        LIMIT ${take} OFFSET ${skip}
      `,
      this.prisma.$queryRaw<any[]>`
        SELECT COUNT(*)::int AS count
        FROM audit_logs al
        WHERE ${baseWhere} AND ${areaFilter}
      `,
    ]);

    return { items, total: totalResult[0]?.count ?? 0, take, skip };
  }

  async findOne(id: string, user?: UserContext) {
    const record = await (this.prisma as any).auditLog.findUnique({ where: { id } });
    if (!record) throw new NotFoundException('Audit log not found');

    if (this.isAdmin(user)) return record;

    const allowed = this.getAllowedAreas(user);
    if (allowed.length === 0) throw new NotFoundException('Audit log not found');

    const area = await this.resolveEntityArea(record.entityType, record.entityId);
    if (!area || !allowed.includes(area.toUpperCase())) {
      throw new NotFoundException('Audit log not found');
    }

    return record;
  }
}

import { NotFoundException } from '@nestjs/common';
import { AuditService } from '../src/audit/audit.service';

type AuditRow = { id: string; actorUserId: string; actorRole: string; action: string; entityType: string; entityId: string; metadata: string | null; createdAt: Date };
type ReportRow = { id: string; area: string };
type ImportLogRow = { id: string; reportId: string | null };
type ConflictRow = { id: string; importLogId: string };
type EvidenceRow = { id: string; reportId: string };

function resolveAreaForAudit(audit: AuditRow, reports: ReportRow[], importLogs: ImportLogRow[], conflicts: ConflictRow[], evidence: EvidenceRow[]): string | null {
  if (audit.entityType === 'Report') {
    return reports.find(r => r.id === audit.entityId)?.area ?? null;
  }
  if (audit.entityType === 'ImportLog' || audit.entityType === 'ImportPreview') {
    const il = importLogs.find(i => i.id === audit.entityId);
    if (!il?.reportId) return null;
    return reports.find(r => r.id === il.reportId)?.area ?? null;
  }
  if (audit.entityType === 'ConflictRecord') {
    const cr = conflicts.find(c => c.id === audit.entityId);
    if (!cr) return null;
    const il = importLogs.find(i => i.id === cr.importLogId);
    if (!il?.reportId) return null;
    return reports.find(r => r.id === il.reportId)?.area ?? null;
  }
  if (audit.entityType === 'ReportEvidence') {
    const ev = evidence.find(e => e.id === audit.entityId);
    if (!ev) return null;
    return reports.find(r => r.id === ev.reportId)?.area ?? null;
  }
  return null;
}

function makeFakePrisma(opts: { audits: AuditRow[]; reports: ReportRow[]; importLogs?: ImportLogRow[]; conflicts?: ConflictRow[]; evidence?: EvidenceRow[] }) {
  const ils = opts.importLogs ?? [];
  const crs = opts.conflicts ?? [];
  const evs = opts.evidence ?? [];

  function filterAudits(query: any): AuditRow[] {
    let items = [...opts.audits];
    if (query.actorUserId) items = items.filter(a => a.actorUserId === query.actorUserId);
    if (query.action) items = items.filter(a => a.action === query.action);
    if (query.entityType) items = items.filter(a => a.entityType === query.entityType);
    if (query.entityId) items = items.filter(a => a.entityId === query.entityId);
    if (query.from) items = items.filter(a => a.createdAt >= new Date(query.from));
    if (query.to) items = items.filter(a => a.createdAt <= new Date(query.to));
    return items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  function filterByArea(items: AuditRow[], allowedAreas: string[]): AuditRow[] {
    return items.filter(a => {
      const area = resolveAreaForAudit(a, opts.reports, ils, crs, evs);
      return area !== null && allowedAreas.includes(area.toUpperCase());
    });
  }

  return {
    auditLog: {
      create: async ({ data }: any) => { const rec = { id: `a-new`, ...data, createdAt: new Date() }; opts.audits.push(rec); return rec; },
      findUnique: async ({ where }: any) => opts.audits.find(a => a.id === where.id) || null,
    },
    report: {
      findUnique: async ({ where }: any) => opts.reports.find(r => r.id === where.id) || null,
      findMany: async ({ where }: any) => {
        if (where?.id?.in) return opts.reports.filter(r => where.id.in.includes(r.id));
        return opts.reports;
      },
    },
    importLog: {
      findUnique: async ({ where }: any) => ils.find(il => il.id === where.id) || null,
    },
    conflictRecord: {
      findUnique: async ({ where }: any) => crs.find(c => c.id === where.id) || null,
    },
    reportEvidence: {
      findUnique: async ({ where }: any) => evs.find(e => e.id === where.id) || null,
    },
    $queryRaw: async (stringsOrSql: any, ...restValues: any[]) => {
      let rawSql: string;
      let allVals: any[];

      if (Array.isArray(stringsOrSql)) {
        rawSql = stringsOrSql.join('?');
        function flatten(v: any): any[] {
          if (v == null) return [];
          if (Array.isArray(v)) return v.flatMap(flatten);
          if (typeof v === 'object' && 'values' in v) return flatten(v.values);
          return [v];
        }
        allVals = restValues.flatMap(flatten);
      } else {
        rawSql = stringsOrSql.strings ? stringsOrSql.strings.join('?') : String(stringsOrSql);
        function flatten2(v: any): any[] {
          if (v == null) return [];
          if (Array.isArray(v)) return v.flatMap(flatten2);
          if (typeof v === 'object' && 'values' in v) return flatten2(v.values);
          return [v];
        }
        allVals = flatten2(stringsOrSql.values ?? []);
      }

      const isCount = rawSql.includes('COUNT(*)');
      function sqlContains(sql: any, needle: string): boolean {
        if (!sql) return false;
        if (typeof sql === 'string') return sql.includes(needle);
        if (sql.strings) return sql.strings.some((s: string) => s.includes(needle)) || sqlContains(sql.values, needle);
        if (Array.isArray(sql)) return sql.some((v: any) => sqlContains(v, needle));
        return false;
      }
      const hasAreaFilter = sqlContains(stringsOrSql, 'UPPER(COALESCE') || sqlContains(restValues, 'UPPER(COALESCE');

      const query: any = {};
      const areaCodes: string[] = [];
      let takeVal: number | undefined;
      let skipVal: number | undefined;

      for (const v of allVals) {
        if (typeof v === 'string') {
          if (['REPORT_VALIDATED','REPORT_GENERATED','REPORT_ARCHIVED','IMPORT_PREVIEW','IMPORT_EXECUTED','IMPORT_REUSED','CONFLICT_DETECTED','CONFLICT_RESOLVED','REPORT_SECTION_UPDATED','REPORT_EVIDENCE_UPLOADED','REPORT_EVIDENCE_REPLACED','REPORT_EVIDENCE_DELETED'].includes(v)) query.action = v;
          else if (['Report','ImportLog','ImportPreview','ConflictRecord','ReportEvidence'].includes(v)) query.entityType = v;
          else if (/^[A-Z]{3,12}$/.test(v) && !['AND','NOT','SET','ASC','DESC','NULL','CASE','WHEN','THEN','ELSE','END','FROM','JOIN','WHERE','SELECT','ORDER','LIMIT','OFFSET','UPPER','COALESCE','IN','ON','AS','INTO','LEFT','RIGHT','INNER','OUTER'].includes(v)) areaCodes.push(v);
        }
        if (v instanceof Date) { if (rawSql.includes('>=')) query.from = v.toISOString(); else if (rawSql.includes('<=')) query.to = v.toISOString(); }
        if (typeof v === 'number') {
          if (takeVal === undefined && rawSql.includes('LIMIT')) takeVal = v;
          else if (skipVal === undefined && rawSql.includes('OFFSET')) skipVal = v;
        }
      }

      let items = filterAudits(query);
      if (hasAreaFilter) {
        if (areaCodes.length > 0) items = filterByArea(items, areaCodes);
        else items = [];
      }

      if (isCount) return [{ count: items.length }];
      const skip = skipVal ?? 0;
      const take = takeVal ?? items.length;
      return items.slice(skip, skip + take).map(a => ({
        id: a.id, actorUserId: a.actorUserId, actorRole: a.actorRole,
        action: a.action, entityType: a.entityType, entityId: a.entityId,
        metadata: a.metadata, ipAddress: null, userAgent: null, createdAt: a.createdAt,
      }));
    },
  } as any;
}

const now = new Date();
const LAMPUNG_AUDIT: AuditRow = { id: 'a1', actorUserId: 'u1', actorRole: 'ADMIN', action: 'REPORT_VALIDATED', entityType: 'Report', entityId: 'r-lamp', metadata: null, createdAt: now };
const MEDAN_AUDIT: AuditRow = { id: 'a2', actorUserId: 'u1', actorRole: 'ADMIN', action: 'REPORT_GENERATED', entityType: 'Report', entityId: 'r-med', metadata: null, createdAt: new Date(now.getTime() - 1000) };
const BATAM_AUDIT: AuditRow = { id: 'a3', actorUserId: 'u1', actorRole: 'ADMIN', action: 'REPORT_ARCHIVED', entityType: 'Report', entityId: 'r-btm', metadata: null, createdAt: new Date(now.getTime() - 2000) };
const IMPORT_AUDIT: AuditRow = { id: 'a4', actorUserId: 'u1', actorRole: 'ADMIN', action: 'IMPORT_EXECUTED', entityType: 'ImportLog', entityId: 'il-lamp', metadata: null, createdAt: new Date(now.getTime() - 3000) };
const CONFLICT_AUDIT: AuditRow = { id: 'a5', actorUserId: 'u1', actorRole: 'ADMIN', action: 'CONFLICT_RESOLVED', entityType: 'ConflictRecord', entityId: 'cr-lamp', metadata: null, createdAt: new Date(now.getTime() - 4000) };
const EVIDENCE_AUDIT: AuditRow = { id: 'a6', actorUserId: 'u1', actorRole: 'ADMIN', action: 'REPORT_EVIDENCE_UPLOADED', entityType: 'ReportEvidence', entityId: 'ev-lamp', metadata: null, createdAt: new Date(now.getTime() - 5000) };
const ORPHAN_AUDIT: AuditRow = { id: 'a7', actorUserId: 'u1', actorRole: 'ADMIN', action: 'IMPORT_PREVIEW', entityType: 'ImportPreview', entityId: 'ephemeral-1', metadata: null, createdAt: new Date(now.getTime() - 6000) };

const REPORTS: ReportRow[] = [
  { id: 'r-lamp', area: 'LAMPUNG' },
  { id: 'r-med', area: 'MEDAN' },
  { id: 'r-btm', area: 'BATAM' },
];
const IMPORT_LOGS: ImportLogRow[] = [{ id: 'il-lamp', reportId: 'r-lamp' }];
const CONFLICTS: ConflictRow[] = [{ id: 'cr-lamp', importLogId: 'il-lamp' }];
const EVIDENCE: EvidenceRow[] = [{ id: 'ev-lamp', reportId: 'r-lamp' }];

describe('Audit Log Area Scoping', () => {
  function makeService() {
    const audits = [LAMPUNG_AUDIT, MEDAN_AUDIT, BATAM_AUDIT, IMPORT_AUDIT, CONFLICT_AUDIT, EVIDENCE_AUDIT, ORPHAN_AUDIT].map(a => ({ ...a }));
    const prisma = makeFakePrisma({ audits, reports: [...REPORTS], importLogs: [...IMPORT_LOGS], conflicts: [...CONFLICTS], evidence: [...EVIDENCE] });
    return new AuditService(prisma);
  }

  describe('list', () => {
    it('ADMIN can list audit logs across all areas', async () => {
      const svc = makeService();
      const result = await svc.list({}, { role: 'ADMIN' });
      expect(result.items.length).toBe(7);
      expect(result.total).toBe(7);
    });

    it('PIC with LAMPUNG sees only LAMPUNG-related audit logs', async () => {
      const svc = makeService();
      const result = await svc.list({}, { role: 'PIC', allowedAreas: ['LAMPUNG'] });
      const ids = result.items.map((i: any) => i.id);
      expect(ids).toContain('a1');
      expect(ids).not.toContain('a2');
      expect(ids).not.toContain('a3');
      expect(ids).toContain('a4');
      expect(ids).toContain('a5');
      expect(ids).toContain('a6');
      expect(ids).not.toContain('a7');
    });

    it('PIC cannot list audit logs from unauthorized areas', async () => {
      const svc = makeService();
      const result = await svc.list({}, { role: 'PIC', allowedAreas: ['LAMPUNG'] });
      const ids = result.items.map((i: any) => i.id);
      expect(ids).not.toContain('a2');
      expect(ids).not.toContain('a3');
    });

    it('PIC with no area assignments receives empty list', async () => {
      const svc = makeService();
      const result = await svc.list({}, { role: 'PIC', allowedAreas: [] });
      expect(result.items).toHaveLength(0);
      expect(result.total).toBe(0);
    });

    it('PIC with undefined allowedAreas receives empty list', async () => {
      const svc = makeService();
      const result = await svc.list({}, { role: 'PIC' });
      expect(result.items).toHaveLength(0);
      expect(result.total).toBe(0);
    });

    it('orphan records (unresolvable area) are not exposed to PIC', async () => {
      const svc = makeService();
      const result = await svc.list({}, { role: 'PIC', allowedAreas: ['LAMPUNG'] });
      expect(result.items.map((i: any) => i.id)).not.toContain('a7');
    });

    it('pagination total reflects complete authorized count', async () => {
      const svc = makeService();
      const result = await svc.list({ take: 2 }, { role: 'PIC', allowedAreas: ['LAMPUNG'] });
      expect(result.items.length).toBeLessThanOrEqual(2);
      expect(result.total).toBe(4);
    });

    it('PIC with multiple areas sees combined results', async () => {
      const svc = makeService();
      const result = await svc.list({}, { role: 'PIC', allowedAreas: ['LAMPUNG', 'MEDAN'] });
      const ids = result.items.map((i: any) => i.id);
      expect(ids).toContain('a1');
      expect(ids).toContain('a2');
      expect(ids).not.toContain('a3');
    });

    it('consecutive pages have no duplicates', async () => {
      const svc = makeService();
      const p1 = await svc.list({ take: 2, skip: 0 }, { role: 'PIC', allowedAreas: ['LAMPUNG'] });
      const p2 = await svc.list({ take: 2, skip: 2 }, { role: 'PIC', allowedAreas: ['LAMPUNG'] });
      const p1Ids = new Set(p1.items.map((i: any) => i.id));
      const overlap = p2.items.filter((i: any) => p1Ids.has(i.id));
      expect(overlap).toHaveLength(0);
    });

    it('sorting is deterministic across pages', async () => {
      const svc = makeService();
      const p1 = await svc.list({ take: 2, skip: 0 }, { role: 'PIC', allowedAreas: ['LAMPUNG'] });
      const p2 = await svc.list({ take: 2, skip: 2 }, { role: 'PIC', allowedAreas: ['LAMPUNG'] });
      const allDates = [...p1.items, ...p2.items].map((i: any) => new Date(i.createdAt).getTime());
      for (let i = 1; i < allDates.length; i++) {
        expect(allDates[i]).toBeLessThanOrEqual(allDates[i - 1]);
      }
    });
  });

  describe('findOne', () => {
    it('ADMIN can retrieve any audit log', async () => {
      const svc = makeService();
      const record = await svc.findOne('a2', { role: 'ADMIN' });
      expect(record).toBeDefined();
      expect(record.id).toBe('a2');
    });

    it('PIC can retrieve audit log in their area', async () => {
      const svc = makeService();
      const record = await svc.findOne('a1', { role: 'PIC', allowedAreas: ['LAMPUNG'] });
      expect(record).toBeDefined();
      expect(record.entityId).toBe('r-lamp');
    });

    it('PIC cannot retrieve audit log from another area (returns 404)', async () => {
      const svc = makeService();
      await expect(svc.findOne('a2', { role: 'PIC', allowedAreas: ['LAMPUNG'] })).rejects.toThrow(NotFoundException);
    });

    it('PIC with no areas cannot retrieve any audit log', async () => {
      const svc = makeService();
      await expect(svc.findOne('a1', { role: 'PIC', allowedAreas: [] })).rejects.toThrow(NotFoundException);
    });

    it('orphan record is not accessible to PIC', async () => {
      const svc = makeService();
      await expect(svc.findOne('a7', { role: 'PIC', allowedAreas: ['LAMPUNG'] })).rejects.toThrow(NotFoundException);
    });

    it('nonexistent record returns 404 for any user', async () => {
      const svc = makeService();
      await expect(svc.findOne('nonexistent', { role: 'ADMIN' })).rejects.toThrow(NotFoundException);
    });
  });

  describe('invalid areas do not gain access', () => {
    it('PIC with JAMBI allowedAreas cannot see any records', async () => {
      const svc = makeService();
      const result = await svc.list({}, { role: 'PIC', allowedAreas: ['JAMBI'] });
      expect(result.items).toHaveLength(0);
    });

    it('PIC with BENGKULU allowedAreas cannot retrieve records', async () => {
      const svc = makeService();
      await expect(svc.findOne('a1', { role: 'PIC', allowedAreas: ['BENGKULU'] })).rejects.toThrow(NotFoundException);
    });
  });
});

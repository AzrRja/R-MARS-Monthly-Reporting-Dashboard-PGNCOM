export const AUDIT_ACTIONS = {
  IMPORT_PREVIEW: 'IMPORT_PREVIEW',
  IMPORT_EXECUTED: 'IMPORT_EXECUTED',
  IMPORT_REUSED: 'IMPORT_REUSED',
  CONFLICT_DETECTED: 'CONFLICT_DETECTED',
  CONFLICT_RESOLVED: 'CONFLICT_RESOLVED',
  REPORT_VALIDATED: 'REPORT_VALIDATED',
  REPORT_GENERATED: 'REPORT_GENERATED',
  REPORT_ARCHIVED: 'REPORT_ARCHIVED',
  REPORT_SECTION_UPDATED: 'REPORT_SECTION_UPDATED',
  REPORT_EVIDENCE_UPLOADED: 'REPORT_EVIDENCE_UPLOADED',
  REPORT_EVIDENCE_REPLACED: 'REPORT_EVIDENCE_REPLACED',
  REPORT_EVIDENCE_DELETED: 'REPORT_EVIDENCE_DELETED',
} as const;

export type AuditActionName = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

export const CONFLICT_RESOLUTIONS = {
  KEEP_EXISTING: 'KEEP_EXISTING',
  ACCEPT_SOURCE: 'ACCEPT_SOURCE',
  MARK_AS_REVIEWED: 'MARK_AS_REVIEWED',
} as const;

export type ConflictResolutionName = (typeof CONFLICT_RESOLUTIONS)[keyof typeof CONFLICT_RESOLUTIONS];

export type AuthActor = { userId: string; role: string; username?: string };

export function actorFromRequest(req: any): AuthActor {
  const user = req?.user as { userId?: string; role?: string; username?: string } | undefined;
  if (!user?.userId || !user?.role) {
    throw Object.assign(new Error('Unauthorized: missing auth context'), { status: 401 });
  }
  return { userId: user.userId, role: user.role, username: user.username };
}

export function requestMeta(req: any): { ipAddress?: string; userAgent?: string } {
  // Client IP attribution. Express resolves `req.ip` using the configured
  // `trust proxy` setting: with no trusted proxy it is the direct socket
  // address. We never read X-Forwarded-For directly here, because that header
  // is attacker-controlled and would allow audit-log IP spoofing.
  const socketIp = req?.socket?.remoteAddress ?? req?.connection?.remoteAddress;
  const ip = req?.ip ?? socketIp;
  const ua = req?.headers?.['user-agent'];
  return {
    ...(ip ? { ipAddress: String(ip).slice(0, 64) } : {}),
    ...(ua ? { userAgent: String(ua).slice(0, 256) } : {}),
  };
}

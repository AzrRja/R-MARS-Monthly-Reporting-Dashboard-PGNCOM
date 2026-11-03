import * as fs from 'fs';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import * as http from 'http';
import express from 'express';
import helmet from 'helmet';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../src/auth/roles.guard';
import { ROLES_KEY } from '../src/auth/roles.decorator';
import { IS_PUBLIC_KEY } from '../src/auth/public.decorator';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateReportDto } from '../src/reports/dto/create-report.dto';
import { CreateDeviceDto } from '../src/devices/dto/create-device.dto';
import { CreatePermitAttachmentDto } from '../src/attachments/dto/create-attachment.dto';
import { CreateImportLogDto } from '../src/imports/dto/import.dto';
import { CreateReportFileDto } from '../src/report-files/dto/create-report-file.dto';
import { SafeHttpFilter, API_HELMET_OPTIONS, API_BODY_LIMIT } from '../src/common/safe-http.filter';
import { ReportWorkflowService } from '../src/reports/report-workflow.service';
import { GotenbergClient } from '../src/reports/gotenberg.client';

function src(p: string): string {
  return fs.readFileSync(p, 'utf-8');
}

function guardAllows(roles: string[] | undefined, userRole: string | undefined): boolean {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);
  jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key: any) => {
    if (key === IS_PUBLIC_KEY) return undefined;
    if (key === ROLES_KEY) return roles;
    return undefined;
  });
  const ctx = { getHandler: () => ({}), getClass: () => ({}), switchToHttp: () => ({ getRequest: () => ({ user: userRole ? { role: userRole } : undefined }) }) } as any;
  try {
    return (guard.canActivate(ctx) as boolean) === true;
  } catch {
    return false;
  }
}

describe('PLAN N — Security (18 cases)', () => {
  test('1. unauthenticated report request rejected (read requires role, anonymous denied)', () => {
    const s = src('src/reports/reports.controller.ts');
    expect(s).toContain('JwtAuthGuard');
    expect(s).toContain('RolesGuard');
    expect(s).toContain("'ADMIN', 'PIC', 'VIEWER'");
    expect(guardAllows(['ADMIN', 'PIC', 'VIEWER'], undefined)).toBe(false);
  });

  test('2. authenticated VIEWER can read', () => {
    expect(guardAllows(['ADMIN', 'PIC', 'VIEWER'], 'VIEWER')).toBe(true);
  });

  test('3. VIEWER cannot generate', () => {
    const s = src('src/reports/report-workflow.controller.ts');
    expect(s).toContain("@Roles('ADMIN', 'PIC')");
    expect(guardAllows(['ADMIN', 'PIC'], 'VIEWER')).toBe(false);
  });

  test('4. VIEWER cannot import', () => {
    const s = src('src/imports/imports.controller.ts');
    expect(s).toContain("@Roles('ADMIN')");
    expect(guardAllows(['ADMIN'], 'VIEWER')).toBe(false);
    expect(guardAllows(['ADMIN'], 'PIC')).toBe(false);
    expect(guardAllows(['ADMIN'], 'ADMIN')).toBe(true);
  });

  test('5. PIC can validate', () => {
    expect(guardAllows(['ADMIN', 'PIC'], 'PIC')).toBe(true);
  });

  test('6. PIC can generate', () => {
    expect(guardAllows(['ADMIN', 'PIC'], 'PIC')).toBe(true);
  });

  test('7. ADMIN can import', () => {
    expect(guardAllows(['ADMIN'], 'ADMIN')).toBe(true);
  });

  test('8. ADMIN can archive (update/delete guarded ADMIN)', () => {
    const s = src('src/reports/reports.controller.ts');
    expect(s).toContain("@Roles('ADMIN')");
    expect(guardAllows(['ADMIN'], 'ADMIN')).toBe(true);
    expect(guardAllows(['ADMIN'], 'PIC')).toBe(false);
  });

  test('9. invalid JWT rejected', () => {
    expect(() => (jwt as any).verify('not.a.jwt', 'test-secret-n')).toThrow();
  });

  test('10. expired JWT rejected', () => {
    const expired = (jwt as any).sign({ sub: 'u1' }, 'test-secret-n', { expiresIn: '-10s' });
    expect(() => (jwt as any).verify(expired, 'test-secret-n')).toThrow();
  });

  test('11. download cannot cross report boundary (scoped reportId+fileId)', async () => {
    const store = [{ id: 'f1', reportId: 'r1' }, { id: 'f2', reportId: 'r2' }];
    const prisma = {
      report: { findUnique: async ({ where }: any) => (where.id === 'r1' || where.id === 'r2' ? { id: where.id } : null) },
      reportFile: { findFirst: async ({ where }: any) => store.find((f) => f.id === where.id && f.reportId === where.reportId) || null, findMany: async () => [] },
      reportDevice: { findMany: async () => [] },
    } as any;
    const svc = new ReportWorkflowService(prisma, {} as any, {} as any, {} as any, {} as any, new GotenbergClient());
    const ok = await svc.getFile('r1', 'f1');
    expect(ok.id).toBe('f1');
    await expect(svc.getFile('r1', 'f2')).rejects.toThrow();
  });

  test('12. arbitrary filesystem path rejected (no readFile(userPath), objectKey resolved from stored record)', async () => {
    const file = { id: 'f1', reportId: 'r1', objectKey: 'generated/R-MARS_r1_v1.docx' };
    const prisma = {
      report: { findUnique: async () => ({ id: 'r1' }) },
      reportFile: { findFirst: async ({ where }: any) => (where.id === 'f1' && where.reportId === 'r1' ? file : null), findMany: async () => [] },
      reportDevice: { findMany: async () => [] },
    } as any;
    const svc = new ReportWorkflowService(prisma, {} as any, {} as any, {} as any, {} as any, new GotenbergClient());
    await expect(svc.getFile('r1', '../../../etc/passwd')).rejects.toThrow();
    const rec = await svc.getFile('r1', 'f1');
    expect((rec as any).objectKey).toBeUndefined();
    expect(rec.id).toBe('f1');
    const wfSrc = src('src/reports/report-workflow.service.ts');
    expect(wfSrc).toContain('findFirst({ where: { id: fileId, reportId }');
    expect(wfSrc).not.toContain('req.query.path');
    expect(wfSrc).not.toContain('readFile(req');
  });

  test('13. path traversal rejected (fileName DTO validation)', async () => {
    const dto = plainToInstance(CreatePermitAttachmentDto, { reportId: 'r1', fileName: '../../evil.docx', objectKey: 'k1', mimeType: 'application/pdf' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    const dto2 = plainToInstance(CreateReportFileDto, { reportId: 'r1', fileType: 'DOCX', fileName: '../evil.docx', objectKey: 'k', templateVersion: 'v' });
    expect((await validate(dto2)).length).toBeGreaterThan(0);
  });

  test('14. unknown DTO fields rejected (whitelist configured in main.ts)', async () => {
    const { ValidationPipe } = await import('@nestjs/common');
    const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
    const meta = { type: 'body' as const, metatype: CreateReportDto, data: undefined };
    await expect(pipe.transform({ region: 'REGION I', area: 'LAMPUNG', periodStart: '2026-08-21', periodEnd: '2026-09-20', templateVersion: 'v', hacker: 'x' } as any, meta as any)).rejects.toThrow();
    expect(src('src/main.ts')).toContain('forbidNonWhitelisted: true');
  });

  test('15. invalid IDs rejected (DTO validation requires non-empty strings)', async () => {
    const dto = plainToInstance(CreateDeviceDto, { aliasRaw: '', location: 'Lampung', radioType: 'PNC460 UL', serialNumber: 'S', subscribeNumber: '0000163' });
    expect((await validate(dto)).length).toBeGreaterThan(0);
    const imp = plainToInstance(CreateImportLogDto, { sourceName: 'x', sourceType: 'EVIL_TYPE' });
    expect((await validate(imp)).length).toBeGreaterThan(0);
  });

  test('16. CORS rejects unauthorized origin (WEB_ORIGIN allowlist, credentials without wildcard)', () => {
    const mainSrc = src('src/main.ts');
    expect(mainSrc).toContain('WEB_ORIGIN');
    expect(mainSrc).toContain('credentials: true');
    expect(mainSrc).not.toContain("origin: '*'");
    expect(mainSrc).not.toContain('origin: "*"');
  });

  test('17. rate limit configured for login/generate (Throttler + APP_GUARD)', () => {
    const loginSrc = src('src/auth/auth.controller.ts');
    const wfSrc = src('src/reports/report-workflow.controller.ts');
    const appSrc = src('src/app.module.ts');
    expect(loginSrc).toContain('@Throttle');
    expect(wfSrc).toContain('@Throttle');
    expect(appSrc).toContain('ThrottlerGuard');
    expect(appSrc).toContain('ThrottlerModule.forRoot');
  });

  test('18. secrets are not returned in errors (SafeHttpFilter redacts)', () => {
    const filter = new SafeHttpFilter();
    const json = jest.fn();
    const status = jest.fn(() => ({ json }));
    const host = { switchToHttp: () => ({ getResponse: () => ({ status }) }) } as any;
    const { HttpException } = require('@nestjs/common');
    filter.catch(new HttpException({ code: 'X', message: 'fail DATABASE_URL=postgres://x and JWT_SECRET=abc at C:\\secret\\path\\file.ts' }, 400), host);
    const payload = json.mock.calls[0][0];
    expect(JSON.stringify(payload)).not.toContain('postgres://x');
    expect(JSON.stringify(payload)).not.toContain('C:\\secret');
    expect(payload.statusCode).toBe(400);
    expect(payload.code).toBeDefined();
  });

  test('18b. 429 logs method+path (not redacted), drops query string, exposes retryAfter', () => {
    const { Logger } = require('@nestjs/common');
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    try {
      const filter = new SafeHttpFilter();
      const json = jest.fn();
      const status = jest.fn(() => ({ json }));
      const headers: Record<string, string> = { 'Retry-After': '60' };
      const res = { status, getHeader: (n: string) => headers[n], get: (n: string) => headers[n] };
      const req = {
        method: 'POST',
        baseUrl: '',
        path: '/auth/login',
        url: '/auth/login?token=secret',
        route: { path: '/auth/login' },
      };
      const host = { switchToHttp: () => ({ getResponse: () => res, getRequest: () => req }) } as any;
      const { HttpException } = require('@nestjs/common');
      filter.catch(new HttpException({ code: 'RATE_LIMITED', message: 'ThrottlerException: Too Many Requests' }, 429), host);

      const logged = warnSpy.mock.calls.map((c: any[]) => String(c[0])).join('\n');
      expect(logged).toContain('POST /auth/login -> 429 RATE_LIMITED');
      expect(logged).not.toContain('POST [PATH]');
      expect(logged).not.toContain('?');
      expect(logged).not.toContain('token=');
      expect(logged).not.toContain('secret');

      const payload = json.mock.calls[0][0];
      expect(payload.statusCode).toBe(429);
      expect(payload.code).toBe('RATE_LIMITED');
      expect(payload.retryAfter).toBe(60);
      expect(JSON.stringify(payload)).not.toContain('secret');
    } finally {
      warnSpy.mockRestore();
    }
  });

  test('18c. routeTarget strips query strings and never leaks them', () => {
    const { routeTarget } = require('../src/common/safe-http.filter');
    expect(routeTarget({ method: 'POST', url: '/auth/login?token=abc123' })).toBe('POST /auth/login');
    expect(routeTarget({ method: 'GET', baseUrl: '/api', route: { path: '/reports' } })).toBe('GET /api/reports');
    expect(routeTarget({ method: 'GET', url: '/audit-logs?password=hunter2' })).toBe('GET /audit-logs');
    expect(routeTarget(undefined)).toBeNull();
    expect(routeTarget({})).toBeNull();
  });

  test('18d. non-429 response body keeps legacy shape (no retryAfter)', () => {
    const filter = new SafeHttpFilter();
    const json = jest.fn();
    const status = jest.fn(() => ({ json }));
    const host = { switchToHttp: () => ({ getResponse: () => ({ status }), getRequest: () => undefined }) } as any;
    const { HttpException } = require('@nestjs/common');
    filter.catch(new HttpException({ code: 'X', message: 'bad input' }, 400), host);
    const payload = json.mock.calls[0][0];
    expect(payload).toEqual({ statusCode: 400, code: 'X', message: 'bad input' });
    expect('retryAfter' in payload).toBe(false);
  });

  test('18e. throttle defaults unchanged and env overrides are validated', () => {
    const cfgSrc = src('src/common/throttle.config.ts');
    expect(cfgSrc).toContain("readPositiveIntEnv('THROTTLE_TTL', 60000)");
    expect(cfgSrc).toContain("readPositiveIntEnv('THROTTLE_GLOBAL_LIMIT', 100)");
    expect(cfgSrc).toContain("readPositiveIntEnv('THROTTLE_LOGIN_LIMIT', 10)");
    expect(cfgSrc).toContain("readPositiveIntEnv('THROTTLE_GENERATE_LIMIT', 10)");
    expect(cfgSrc).toContain("readPositiveIntEnv('THROTTLE_VALIDATE_LIMIT', 20)");
    expect(cfgSrc).toContain("readPositiveIntEnv('THROTTLE_IMPORT_LIMIT', 30)");

    const previous = process.env.THROTTLE_LOGIN_LIMIT;
    try {
      process.env.THROTTLE_LOGIN_LIMIT = 'not-a-number';
      jest.resetModules();
      expect(() => require('../src/common/throttle.config')).toThrow(/THROTTLE_LOGIN_LIMIT/);

      process.env.THROTTLE_LOGIN_LIMIT = '0';
      jest.resetModules();
      expect(() => require('../src/common/throttle.config')).toThrow(/THROTTLE_LOGIN_LIMIT/);

      process.env.THROTTLE_LOGIN_LIMIT = '25';
      jest.resetModules();
      expect(require('../src/common/throttle.config').THROTTLE_LOGIN_LIMIT).toBe(25);
    } finally {
      if (previous === undefined) delete process.env.THROTTLE_LOGIN_LIMIT;
      else process.env.THROTTLE_LOGIN_LIMIT = previous;
      jest.resetModules();
    }
  });

  test('RBAC matrix enforced across controllers (source inspection)', () => {
    expect(src('src/devices/devices.controller.ts')).toContain("@Roles('ADMIN')");
    expect(src('src/devices/devices.controller.ts')).toContain('JwtAuthGuard');
    expect(src('src/attachments/attachments.controller.ts')).toContain("@Post('permit')");
    expect(src('src/attachments/attachments.controller.ts')).toContain('JwtAuthGuard');
    expect(src('src/report-files/report-files.controller.ts')).toContain('JwtAuthGuard');
    expect(src('src/report-assembly/report-assembly.controller.ts')).toContain('JwtAuthGuard');
    expect(src('src/report-generator/report-generator.controller.ts')).toContain('JwtAuthGuard');
    expect(src('src/auth/auth.controller.ts')).toContain('@Public()');
  });

  test('passwords hashed with bcrypt cost 12, never plaintext (N.1)', async () => {
    const authSrc = src('src/auth/auth.service.ts');
    expect(authSrc).toContain('BCRYPT_ROUNDS = 12');
    expect(authSrc).toContain('passwordHash');
    expect(authSrc).not.toContain('password: dto.password');
    const hash = await bcrypt.hash('secret123', 12);
    expect(hash).not.toContain('secret123');
    expect(await bcrypt.compare('secret123', hash)).toBe(true);
  });

  test('19. workflow generate response omits objectKey (reused path)', () => {
    const wfSrc = src('src/reports/report-workflow.service.ts');
    const reusedBlock = wfSrc.split('reused: true')[1]?.split('sourceHash: templateHash')[0] || '';
    expect(reusedBlock).toContain('reportFile:');
    expect(reusedBlock).not.toContain('objectKey');
  });

  test('20. workflow generate response omits objectKey (fresh path)', () => {
    const wfSrc = src('src/reports/report-workflow.service.ts');
    const freshBlock = wfSrc.split('reused: false')[1]?.split('sourceHash: result.sourceHash')[0] || '';
    expect(freshBlock).toContain('reportFile:');
    expect(freshBlock).not.toContain('objectKey');
  });

  test('21. GenerateReportResponseDto excludes objectKey', () => {
    const dtoSrc = src('src/reports/dto/report-workflow.dto.ts');
    const genClass = dtoSrc.split('class GenerateReportResponseDto')[1]?.split('class ')[0] || '';
    expect(genClass).not.toContain('objectKey');
  });

  test('22. ReportFileDto excludes objectKey', () => {
    const dtoSrc = src('src/reports/dto/report-workflow.dto.ts');
    const fileClass = dtoSrc.split('class ReportFileDto')[1]?.split('}')[0] || '';
    expect(fileClass).not.toContain('objectKey');
  });

  test('23. body-parser 413 (entity.too.large) mapped to clean 413, not 500', () => {
    const filter = new SafeHttpFilter();
    const json = jest.fn();
    const status = jest.fn(() => ({ json }));
    const host = { switchToHttp: () => ({ getResponse: () => ({ status }), getRequest: () => undefined }) } as any;
    // Shape thrown by raw-body / body-parser before it reaches a controller.
    const err: any = new Error('request entity too large');
    err.type = 'entity.too.large';
    err.status = 413;
    err.statusCode = 413;
    filter.catch(err, host);
    const payload = json.mock.calls[0][0];
    expect(payload.statusCode).toBe(413);
    expect(payload.code).toBe('PAYLOAD_TOO_LARGE');
    expect(status).toHaveBeenCalledWith(413);
  });

  test('24. body-parser malformed JSON (400) mapped to clean 400, not 500', () => {
    const filter = new SafeHttpFilter();
    const json = jest.fn();
    const status = jest.fn(() => ({ json }));
    const host = { switchToHttp: () => ({ getResponse: () => ({ status }), getRequest: () => undefined }) } as any;
    const err: any = new Error('Unexpected token in JSON');
    err.type = 'entity.parse.failed';
    err.status = 400;
    filter.catch(err, host);
    const payload = json.mock.calls[0][0];
    expect(payload.statusCode).toBe(400);
    expect(payload.code).toBe('BAD_REQUEST');
    expect(status).toHaveBeenCalledWith(400);
  });

  test('25. unknown middleware status is not echoed (falls back to 500)', () => {
    const filter = new SafeHttpFilter();
    const json = jest.fn();
    const status = jest.fn(() => ({ json }));
    const host = { switchToHttp: () => ({ getResponse: () => ({ status }), getRequest: () => undefined }) } as any;
    const err: any = new Error('weird');
    err.status = 599;
    filter.catch(err, host);
    const payload = json.mock.calls[0][0];
    expect(payload.statusCode).toBe(500);
    expect(payload.code).toBe('INTERNAL_ERROR');
  });

  test('26. API Helmet sets a restrictive CSP, CORP, and JSON body limit', () => {
    const mainSrc = src('src/main.ts');
    // Wiring: the shared helmet policy and the shared body limit must both be used.
    expect(mainSrc).toContain('helmet(API_HELMET_OPTIONS)');
    expect(mainSrc).toContain('express.json({ limit: API_BODY_LIMIT })');
    expect(mainSrc).toContain('express.urlencoded({ extended: false, limit: API_BODY_LIMIT })');
    expect(mainSrc).not.toContain('contentSecurityPolicy: false');

    // Policy: all five CSP directives, none of them relaxed.
    const directives = (API_HELMET_OPTIONS.contentSecurityPolicy as { directives: Record<string, string[]> }).directives;
    expect(directives['default-src']).toEqual(["'none'"]);
    expect(directives['base-uri']).toEqual(["'none'"]);
    expect(directives['frame-ancestors']).toEqual(["'none'"]);
    expect(directives['form-action']).toEqual(["'none'"]);
    expect(directives['object-src']).toEqual(["'none'"]);
    expect((API_HELMET_OPTIONS.contentSecurityPolicy as { useDefaults?: boolean }).useDefaults).toBe(false);

    // CORP pinned to same-site; COEP stays off so cross-origin assets still load.
    expect(API_HELMET_OPTIONS.crossOriginResourcePolicy).toEqual({ policy: 'same-site' });
    expect(API_HELMET_OPTIONS.crossOriginEmbedderPolicy).toBe(false);
  });
});

/**
 * HTTP BEHAVIORAL TESTS — real socket, real Express 5 middleware chain.
 *
 * These are deliberately separate from the unit tests above: they boot a minimal
 * Express application that mirrors the middleware wiring in `src/main.ts`
 * (helmet → body parsers → CORS → SafeHttpFilter) and talk to it over
 * `app.listen(0)` on a dynamically allocated port.
 *
 * Scope limits, stated plainly:
 * - Nest, Prisma, and the database are NOT involved. Nothing here connects to or
 *   mutates the database, and no application server is started or stopped.
 * - `src/main.ts` itself is not imported, because importing it would run
 *   `bootstrap()` and open a database connection. The helmet policy and body
 *   limit are imported from `safe-http.filter.ts`, which is side-effect free, so
 *   the values under test are the same ones the HTTP stack is wired with.
 * - This verifies the middleware chain, not the full Nest runtime.
 */
describe('HTTP behavioral — middleware chain over a real socket', () => {
  const ALLOWED_ORIGIN = 'http://localhost:3000';
  const BLOCKED_ORIGIN = 'http://evil.example';

  /**
   * `@nestjs/platform-express`'s ExpressAdapter.enableCors(options) is literally
   * `this.use(cors(options))`, so this is the same middleware Nest registers —
   * only without the Nest wrapper. `cors` is a transitive dependency and no
   * @types/cors is installed, hence the require() + cast.
   */
  const cors = require('cors') as (options?: unknown) => express.RequestHandler;

  let server: http.Server | undefined;
  let baseUrl = '';

  /** Mirrors the src/main.ts wiring without Nest, Prisma, or the database. */
  function buildApp(): express.Express {
    const app = express();
    app.use(helmet(API_HELMET_OPTIONS));
    app.use(express.json({ limit: API_BODY_LIMIT }));
    app.use(express.urlencoded({ extended: false, limit: API_BODY_LIMIT }));
    app.use(cors({
      // Array form — exactly the shape src/main.ts builds from WEB_ORIGIN.
      // A bare string would pin the header unconditionally (cors' "fixed
      // origin" branch) and would NOT reject an unknown Origin.
      origin: [ALLOWED_ORIGIN],
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      credentials: true,
      exposedHeaders: ['Retry-After', 'X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset'],
    }));

    app.get('/ok', (_req, res) => {
      res.json({ ok: true });
    });
    app.post('/echo', (req, res) => {
      res.json({ received: true, keys: Object.keys(req.body ?? {}) });
    });
    app.get('/boom', () => {
      throw new Error('kaboom C:\\internal\\path\\service.ts:42 DATABASE_URL=postgres://u:p@h:5432/db');
    });

    // SafeHttpFilter, reached exactly as Nest reaches it.
    app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
      new SafeHttpFilter().catch(err, {
        switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
      } as any);
    });

    return app;
  }

  beforeAll(async () => {
    server = http.createServer(buildApp());
    await new Promise<void>((resolve, reject) => {
      server!.once('error', reject);
      server!.listen(0, '127.0.0.1', () => resolve());
    });
    const address = server!.address();
    if (address === null || typeof address === 'string') throw new Error('expected a TCP address');
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      if (!server || !server.listening) {
        resolve();
        return;
      }
      server.close(() => resolve());
      // Drop keep-alive sockets so close() cannot hang on an idle connection.
      server.closeAllConnections?.();
    });
    server = undefined;
  });

  test('C1. Content-Security-Policy carries all five directives over the wire', async () => {
    const res = await fetch(`${baseUrl}/ok`);
    expect(res.status).toBe(200);
    const csp = res.headers.get('content-security-policy');
    expect(csp).not.toBeNull();
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("base-uri 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("form-action 'none'");
    expect(csp).toContain("object-src 'none'");
  });

  test('C2. Cross-Origin-Resource-Policy is same-site', async () => {
    const res = await fetch(`${baseUrl}/ok`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cross-origin-resource-policy')).toBe('same-site');
  });

  test('C3. CORS still allows the configured origin and rejects others', async () => {
    const preflight = await fetch(`${baseUrl}/ok`, {
      method: 'OPTIONS',
      headers: { Origin: ALLOWED_ORIGIN, 'Access-Control-Request-Method': 'GET' },
    });
    expect(preflight.headers.get('access-control-allow-origin')).toBe(ALLOWED_ORIGIN);
    expect(preflight.headers.get('access-control-allow-credentials')).toBe('true');

    const allowed = await fetch(`${baseUrl}/ok`, { headers: { Origin: ALLOWED_ORIGIN } });
    expect(allowed.headers.get('access-control-allow-origin')).toBe(ALLOWED_ORIGIN);

    const blocked = await fetch(`${baseUrl}/ok`, { headers: { Origin: BLOCKED_ORIGIN } });
    expect(blocked.headers.get('access-control-allow-origin')).toBeNull();
  });

  test('C4. oversized JSON body returns 413 with a sanitized body', async () => {
    const oversized = JSON.stringify({ data: 'x'.repeat(2 * 1024 * 1024) });
    expect(oversized.length).toBeGreaterThan(1024 * 1024);
    const res = await fetch(`${baseUrl}/echo`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: oversized,
    });
    expect(res.status).toBe(413);
    const payload = await res.json();
    expect(payload).toEqual({
      statusCode: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Request body exceeds the allowed size limit',
    });
    expect(JSON.stringify(payload)).not.toContain('x'.repeat(64));
    expect(JSON.stringify(payload)).not.toContain('stack');
  });

  test('C5. malformed JSON returns 400 with a sanitized body', async () => {
    const res = await fetch(`${baseUrl}/echo`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"broken":',
    });
    expect(res.status).toBe(400);
    const payload = await res.json();
    expect(payload).toEqual({
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'Malformed request body',
    });
    expect(JSON.stringify(payload)).not.toContain('broken');
    expect(JSON.stringify(payload)).not.toContain('stack');
  });

  test('C6. an in-range body is accepted, proving the parsers still work', async () => {
    const res = await fetch(`${baseUrl}/echo`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ a: 1, b: 2 }),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ received: true, keys: ['a', 'b'] });
  });

  test('C7. unexpected error returns 500 and leaks no internals', async () => {
    const res = await fetch(`${baseUrl}/boom`);
    expect(res.status).toBe(500);
    const raw = await res.text();
    expect(raw).not.toContain('kaboom');
    expect(raw).not.toContain('DATABASE_URL');
    expect(raw).not.toContain('postgres://');
    expect(raw).not.toContain('C:\\internal');
    expect(raw).not.toContain('service.ts:42');
    expect(raw).not.toContain('at ');
    const payload = JSON.parse(raw);
    expect(payload).toEqual({ statusCode: 500, code: 'INTERNAL_ERROR', message: 'Internal server error' });
  });
});

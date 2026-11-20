import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { HelmetOptions } from 'helmet';

const SECRET_KEYS = ['JWT_SECRET', 'DATABASE_URL', 'GOTENBERG_URL', 'passwordHash'];

/**
 * Helmet configuration shared by the HTTP stack.
 *
 * Kept in a dependency-free module so it can be asserted by behavioral tests
 * without importing `main.ts` (which boots the full Nest application and opens
 * a database connection). The API serves JSON only: no HTML is ever rendered,
 * no static assets are served, and no Swagger UI is mounted, so a maximally
 * restrictive policy is safe.
 */
export const API_HELMET_OPTIONS: HelmetOptions = {
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      'default-src': ["'none'"],
      'base-uri': ["'none'"],
      'frame-ancestors': ["'none'"],
      'form-action': ["'none'"],
      'object-src': ["'none'"],
    },
  },
  crossOriginResourcePolicy: { policy: 'same-site' },
  crossOriginEmbedderPolicy: false,
};

/**
 * Global JSON / urlencoded body limit. File uploads use their own multer caps,
 * so this only needs to cover ordinary request bodies.
 *
 * Lives beside API_HELMET_OPTIONS so the value the behavioral tests size their
 * oversized payload against is the same one the HTTP stack is wired with.
 */
export const API_BODY_LIMIT = process.env.JSON_BODY_LIMIT || '1mb';

/**
 * Body-parser (and some other middleware) reject the request before it reaches
 * a controller and throw a plain `Error` carrying an HTTP `status`/`statusCode`
 * property, not a Nest `HttpException`. Without this mapping those errors fall
 * through to the generic 500 branch, so an oversized body or malformed JSON is
 * reported as an internal error instead of the correct 4xx.
 *
 * Only a small, known set of status codes is surfaced; anything else is treated
 * as an internal error so we never echo an attacker-chosen status.
 */
const SAFE_MIDDLEWARE_STATUS: Record<number, { code: string; message: string }> = {
  400: { code: 'BAD_REQUEST', message: 'Malformed request body' },
  413: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body exceeds the allowed size limit' },
  415: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Unsupported request content type' },
};

/**
 * `type` values emitted by body-parser / raw-body for request bodies that are
 * rejected before a controller runs. Requiring a known type is what keeps an
 * unrelated `Error` that merely happens to carry a numeric `status`/`statusCode`
 * from being reported as a client error.
 */
const BODY_PARSER_STATUS_BY_TYPE: Record<string, number> = {
  'entity.parse.failed': 400,
  'entity.verify.failed': 403,
  'request.aborted': 400,
  'request.size.invalid': 400,
  'entity.too.large': 413,
  'charset.unsupported': 415,
  'encoding.unsupported': 415,
};

function middlewareStatus(exception: unknown): { status: number; code: string; message: string } | null {
  if (!exception || typeof exception !== 'object') return null;
  const type = (exception as { type?: unknown }).type;
  if (typeof type !== 'string') return null;
  const status = BODY_PARSER_STATUS_BY_TYPE[type];
  if (status === undefined) return null;
  const mapped = SAFE_MIDDLEWARE_STATUS[status];
  return mapped ? { status, ...mapped } : null;
}

function sanitize(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  let out = value;
  for (const k of SECRET_KEYS) {
    if (out.includes(k)) out = out.split(k).join('[REDACTED]');
  }
  out = out.replace(/[A-Za-z]:\\[^\s"']*/g, '[PATH]');
  out = out.replace(/\/[a-z0-9_\-./]*\/[a-z0-9_\-.]+/gi, (m) => (m.includes('reports') ? m : '[PATH]'));
  return out;
}

/**
 * Route target for logging: "<METHOD> <path>".
 *
 * Built OUTSIDE sanitize() so the route is not redacted to "[PATH]".
 * Query strings are always stripped, so tokens/passwords never reach the log.
 * When the matched route is known, `req.route.path` is used: it yields the
 * route pattern (e.g. "/auth/login") instead of concrete parameter values.
 */
export function routeTarget(req: any): string | null {
  if (!req || typeof req !== 'object') return null;
  const method = typeof req.method === 'string' ? req.method.trim() : '';
  if (!method) return null;

  const base = typeof req.baseUrl === 'string' ? req.baseUrl : '';
  const routePath = typeof req?.route?.path === 'string' ? req.route.path : null;
  const raw = routePath !== null ? `${base}${routePath}` : typeof req.path === 'string' ? req.path : typeof req.url === 'string' ? req.url : '';

  const path = raw.split('?')[0].split('#')[0];
  if (!path) return null;
  return `${method} ${path.startsWith('/') ? path : `/${path}`}`;
}

/** Reads the Retry-After header (seconds) already set by the throttler. */
function readRetryAfterSeconds(res: any): number | undefined {
  if (!res) return undefined;
  let raw: unknown;
  try {
    if (typeof res.getHeader === 'function') raw = res.getHeader('Retry-After');
    else if (typeof res.get === 'function') raw = res.get('Retry-After');
  } catch {
    return undefined;
  }
  const value = Array.isArray(raw) ? raw[0] : raw;
  const seconds = typeof value === 'number' ? value : typeof value === 'string' ? Number.parseInt(value.trim(), 10) : NaN;
  return Number.isFinite(seconds) && seconds >= 0 ? Math.floor(seconds) : undefined;
}

@Catch()
export class SafeHttpFilter implements ExceptionFilter {
  private readonly logger = new Logger('SafeHttp');
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<any>();
    const req = typeof ctx.getRequest === 'function' ? ctx.getRequest() : undefined;
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse() as any;
      const code = typeof body === 'object' && body?.code ? String(body.code) : status === 401 ? 'UNAUTHORIZED' : status === 403 ? 'FORBIDDEN' : status === 429 ? 'RATE_LIMITED' : 'BAD_REQUEST';
      const message = typeof body === 'object' && body?.message ? (Array.isArray(body.message) ? body.message.join('; ') : String(body.message)) : exception.message;
      const target = routeTarget(req);
      this.logger.warn(target ? `${target} -> ${status} ${code}` : `${status} ${code}`);
      const payload: Record<string, unknown> = { statusCode: status, code, message: sanitize(message) };
      if (status === 429) {
        const retryAfter = readRetryAfterSeconds(res);
        if (retryAfter !== undefined) payload.retryAfter = retryAfter;
      }
      res.status(status).json(payload);
      return;
    }
    const mw = middlewareStatus(exception);
    if (mw) {
      const target = routeTarget(req);
      this.logger.warn(target ? `${target} -> ${mw.status} ${mw.code}` : `${mw.status} ${mw.code}`);
      res.status(mw.status).json({ statusCode: mw.status, code: mw.code, message: mw.message });
      return;
    }
    this.logger.error('Unhandled error');
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ statusCode: 500, code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
}

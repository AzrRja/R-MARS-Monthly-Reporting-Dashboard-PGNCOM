import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';

const SECRET_KEYS = ['JWT_SECRET', 'DATABASE_URL', 'GOTENBERG_URL', 'passwordHash'];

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
    this.logger.error('Unhandled error');
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ statusCode: 500, code: 'INTERNAL_ERROR', message: 'Internal server error' });
  }
}

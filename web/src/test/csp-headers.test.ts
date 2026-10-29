import { describe, it, expect } from 'vitest';
import { middleware } from '../middleware';
import { NextRequest } from 'next/server';

function makeRequest(path: string, cookie?: string): NextRequest {
  const url = new URL(path, 'http://localhost:3000');
  const headers = new Headers();
  if (cookie) headers.set('cookie', cookie);
  return new NextRequest(url, { headers });
}

describe('Content-Security-Policy header', () => {
  it('is present on authenticated page responses', () => {
    const req = makeRequest('/dashboard', 'rmars_token=test-token');
    const res = middleware(req);
    const csp = res.headers.get('Content-Security-Policy');
    expect(csp).toBeTruthy();
  });

  it('is present on public login page', () => {
    const req = makeRequest('/login');
    const res = middleware(req);
    const csp = res.headers.get('Content-Security-Policy');
    expect(csp).toBeTruthy();
  });

  it('contains restrictive default-src', () => {
    const req = makeRequest('/login');
    const res = middleware(req);
    const csp = res.headers.get('Content-Security-Policy')!;
    expect(csp).toContain("default-src 'self'");
  });

  it('blocks object embedding', () => {
    const req = makeRequest('/login');
    const res = middleware(req);
    const csp = res.headers.get('Content-Security-Policy')!;
    expect(csp).toContain("object-src 'none'");
  });

  it('prevents framing', () => {
    const req = makeRequest('/login');
    const res = middleware(req);
    const csp = res.headers.get('Content-Security-Policy')!;
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it('restricts base-uri', () => {
    const req = makeRequest('/login');
    const res = middleware(req);
    const csp = res.headers.get('Content-Security-Policy')!;
    expect(csp).toContain("base-uri 'self'");
  });

  it('includes upgrade-insecure-requests only in production', () => {
    const req = makeRequest('/login');
    const res = middleware(req);
    const csp = res.headers.get('Content-Security-Policy')!;
    const isProd = process.env.NODE_ENV === 'production';
    if (isProd) {
      expect(csp).toContain('upgrade-insecure-requests');
    } else {
      expect(csp).not.toContain('upgrade-insecure-requests');
    }
  });

  it('only includes unsafe-eval in non-production', () => {
    const req = makeRequest('/login');
    const res = middleware(req);
    const csp = res.headers.get('Content-Security-Policy')!;
    const isProd = process.env.NODE_ENV === 'production';
    if (isProd) {
      expect(csp).not.toContain("'unsafe-eval'");
    } else {
      expect(csp).toContain("'unsafe-eval'");
    }
  });

  it('includes API origin in connect-src', () => {
    const req = makeRequest('/login');
    const res = middleware(req);
    const csp = res.headers.get('Content-Security-Policy')!;
    const apiOrigin = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3100';
    expect(csp).toContain(`connect-src 'self' ${apiOrigin}`);
  });

  it('sets additional security headers', () => {
    const req = makeRequest('/login');
    const res = middleware(req);
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(res.headers.get('Permissions-Policy')).toContain('camera=()');
  });
});

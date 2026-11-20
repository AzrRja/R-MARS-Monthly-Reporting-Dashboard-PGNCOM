import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PUBLIC_PATHS = ['/login', '/_next', '/favicon.ico'];
const PUBLIC_EXACT = ['/'];
const STATIC_FILE_REGEX = /\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp4|webm|woff2?)$/i;

function getCspHeader(): string {
  const apiOrigin = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3100';
  const connectSrc = `'self' ${apiOrigin}`;
  const isProd = process.env.NODE_ENV === 'production';
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src ${connectSrc}`,
    "frame-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    ...(isProd ? ['upgrade-insecure-requests'] : []),
  ];
  return directives.join('; ');
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isStatic = STATIC_FILE_REGEX.test(pathname);
  const isPublic = isStatic || PUBLIC_EXACT.includes(pathname) || PUBLIC_PATHS.some((p) => pathname.startsWith(p));

  let response: NextResponse;
  if (isPublic) {
    response = NextResponse.next();
  } else {
    const token = request.cookies.get('rmars_token')?.value;
    if (!token) {
      const loginUrl = new URL('/login', request.url);
      response = NextResponse.redirect(loginUrl);
    } else {
      response = NextResponse.next();
    }
  }

  response.headers.set('Content-Security-Policy', getCspHeader());
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  return response;
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp4|webm|woff2?)$).*)'],
};

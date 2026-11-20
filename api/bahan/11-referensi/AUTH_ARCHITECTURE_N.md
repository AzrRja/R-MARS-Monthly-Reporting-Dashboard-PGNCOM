# AUTH_ARCHITECTURE_N — R-MARS (PLAN N)

Date: 2026-10-05 | Phase: PLAN N.1–N.5

## Design

- NestJS `AuthModule` (`src/auth/*`) with `AuthService` (bcrypt cost 12), `JwtStrategy` (passport-jwt), `JwtAuthGuard` (respects `@Public()`), `RolesGuard` + `@Roles()`.
- `User` model (`prisma/schema.prisma`): id, username (unique), email (unique, optional), passwordHash (bcrypt, never plaintext), role (`UserRole` ADMIN/PIC/VIEWER), createdAt/updatedAt.
- JWT: `JwtModule.registerAsync` reads `JWT_SECRET` + `JWT_EXPIRES_IN` (default `8h`); fail-fast in production if secret missing/placeholder. Payload: `{ sub, username, role }`.
- Session strategy: HttpOnly cookie `rmars_token` (`HttpOnly`, `Secure` in production, `SameSite=Lax`, `Path=/`, 8h maxAge) set on `POST /auth/login`; cleared on `POST /auth/logout`. Bearer header also accepted (API clients). No long-lived token in localStorage.
- Frontend: `/login` page (`web/src/app/login/page.tsx`) posts to `/auth/login` (cookie set server-side), redirects to `/dashboard`. `web/src/middleware.ts` redirects cookie-less requests to `/login`. Pages call `GET /auth/me` and redirect on 401. `apiFetch` uses `credentials: "include"`.

## Endpoints

- Public: `POST /auth/login`, `GET /health`.
- Authenticated: `GET /auth/me`, `POST /auth/logout`.
- Admin-only: `POST /auth/users`, `GET /auth/users`.

## Env

`JWT_SECRET` (required in prod), `JWT_EXPIRES_IN` (default `8h`). See `.env.example`.

## Gaps

- No refresh tokens (access token 8h only).
- Argon2id preferred by spec but bcrypt-12 used (available dep, appropriate cost).
- `AUDIT_ACTOR_METADATA_REQUIRED`: no actor userId persisted on import/validate/generate/download/archive yet.

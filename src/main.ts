import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import express from 'express';
import { AppModule } from './app.module';
import { SafeHttpFilter, API_HELMET_OPTIONS, API_BODY_LIMIT } from './common/safe-http.filter';
import { validateProductionEnv } from './common/env-validation';
import { parseTrustProxy } from './common/trust-proxy.config';

async function bootstrap() {
  validateProductionEnv();

  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn', 'log'] });
  app.enableShutdownHooks();

  // Trusted reverse-proxy handling. Default: no proxy trust — the direct socket
  // address stays authoritative and forwarded headers are ignored. Configure
  // TRUST_PROXY only with the actual proxy address/CIDR (see trust-proxy.config.ts).
  app.getHttpAdapter().getInstance().set('trust proxy', parseTrustProxy(process.env.TRUST_PROXY));

  // Security headers (CSP / CORP) come from the shared API_HELMET_OPTIONS so the
  // policy asserted by the behavioral tests is exactly the one applied here.
  app.use(helmet(API_HELMET_OPTIONS));
  app.use(cookieParser());

  // Explicit JSON/urlencoded body limits. File uploads use multer with their
  // own per-route caps, so the global JSON parser only needs to cover ordinary
  // request bodies. Oversized bodies are rejected with 413 by SafeHttpFilter.
  const jsonParser = express.json({ limit: API_BODY_LIMIT });
  const urlencodedParser = express.urlencoded({ extended: false, limit: API_BODY_LIMIT });
  app.use(jsonParser);
  app.use(urlencodedParser);

  const webOrigin = process.env.WEB_ORIGIN || 'http://localhost:3000';
  app.enableCors({
    origin: webOrigin.split(',').map((s) => s.trim()).filter(Boolean),
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    credentials: true,
    exposedHeaders: ['Retry-After', 'X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new SafeHttpFilter());

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();

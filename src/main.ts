import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { SafeHttpFilter } from './common/safe-http.filter';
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

  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  }));
  app.use(cookieParser());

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

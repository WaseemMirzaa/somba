import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import type { Env } from './config/env.validation';
import { ZodValidationPipe } from './common/pipes/zod-validation.pipe';
import { EnvelopeInterceptor } from './common/interceptors/envelope.interceptor';
import { IdempotencyInterceptor } from './common/interceptors/idempotency.interceptor';
import { AuditInterceptor } from './common/interceptors/audit.interceptor';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';

/**
 * Applies all global pipes, interceptors, filters, and guards to the app.
 * Called by both bootstrap() (real server) and app-factory.ts (tests)
 * so the test HTTP client exercises the exact same middleware stack.
 */
export function configureApp(app: INestApplication): void {
  app.useGlobalPipes(new ZodValidationPipe());
  app.useGlobalInterceptors(
    new EnvelopeInterceptor(),
    app.get(IdempotencyInterceptor),
    app.get(AuditInterceptor),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalGuards(app.get(JwtAuthGuard), app.get(RolesGuard));
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const cfg = app.get(ConfigService<Env, true>);
  const port = cfg.get('PORT', { infer: true });

  app.enableCors({
    origin: [
      'https://seller.somba.cd',
      'https://warehouse.somba.cd',
      'https://admin.somba.cd',
      'http://localhost:5173',
      'http://localhost:5174',
      'http://localhost:5175',
    ],
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'Accept-Language'],
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  });

  configureApp(app);

  await app.listen(port);
}

bootstrap();

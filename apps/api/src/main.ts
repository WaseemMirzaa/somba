import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import type { Env } from './config/env.validation';

// TODO(U5): import and register ZodValidationPipe, EnvelopeInterceptor,
//   IdempotencyInterceptor, AuditInterceptor, AllExceptionsFilter,
//   JwtAuthGuard, RolesGuard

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

  // TODO(U5): app.useGlobalPipes(new ZodValidationPipe());
  // TODO(U5): app.useGlobalInterceptors(new EnvelopeInterceptor(), app.get(IdempotencyInterceptor), app.get(AuditInterceptor));
  // TODO(U5): app.useGlobalFilters(new AllExceptionsFilter());
  // TODO(U5): app.useGlobalGuards(app.get(JwtAuthGuard), app.get(RolesGuard));

  await app.listen(port);
}

bootstrap();

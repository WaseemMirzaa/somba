import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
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

  app.useGlobalPipes(new ZodValidationPipe());
  app.useGlobalInterceptors(
    new EnvelopeInterceptor(),
    app.get(IdempotencyInterceptor),
    app.get(AuditInterceptor),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalGuards(app.get(JwtAuthGuard), app.get(RolesGuard));

  await app.listen(port);
}

bootstrap();

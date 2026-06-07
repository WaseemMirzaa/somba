import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import type { Env } from './config/env.validation';
import { configureApp } from './app.setup';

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

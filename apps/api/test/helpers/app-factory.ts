import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';

/**
 * Creates a fully bootstrapped Nest test application with the same global
 * middleware stack as the real server (configureApp from main.ts).
 * Passes the DATA_SOURCE_MODE environment variable so the same spec file
 * can be exercised in both mock and live modes.
 */
export async function createTestApp(mode: 'mock' | 'live'): Promise<INestApplication> {
  process.env['DATA_SOURCE_MODE'] = mode;

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
}

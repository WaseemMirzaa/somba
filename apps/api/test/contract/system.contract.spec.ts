import * as request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../helpers/app-factory';
import { zHealthRes, zConfigRes } from '@somba/contracts';

const isLive = process.env['DATA_SOURCE_MODE'] === 'live';

describe('System contract', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // Always boot in mock mode for this suite.
    // Parity (live) mode: /config is data-dependent (fx repo) so that suite
    // is skip-guarded below. /health and /i18n are pure (no DB) and run in both.
    app = await createTestApp('mock');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /health', () => {
    it('returns 200 and matches zHealthRes', async () => {
      const res = await request(app.getHttpServer()).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(() => zHealthRes.parse(res.body.data)).not.toThrow();
      expect(res.body.data.status).toBe('ok');
    });
  });

  // GET /config reads fx via repo — skip in live mode (Sql stub throws NOT_IMPLEMENTED)
  // TODO(P10): unskip when Sql repos land
  const describeConfig = isLive ? describe.skip : describe;

  describeConfig('GET /config', () => {
    it('returns 200, mode=mock, fxRate=2750', async () => {
      const res = await request(app.getHttpServer()).get('/config');
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(() => zConfigRes.parse(res.body.data)).not.toThrow();
      expect(res.body.data.mode).toBe('mock');
      expect(res.body.data.fxRate).toBe(2750);
    });
  });

  // GET /i18n/:locale/:namespace — reads file system, no DB — runs in both modes
  describe('GET /i18n/:locale/:namespace', () => {
    it('GET /i18n/fr/errors returns 200 object', async () => {
      const res = await request(app.getHttpServer()).get('/i18n/fr/errors');
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(typeof res.body.data).toBe('object');
    });

    it('GET /i18n/xx/errors returns 404 NOT_FOUND', async () => {
      const res = await request(app.getHttpServer()).get('/i18n/xx/errors');
      expect(res.status).toBe(404);
      expect(res.body.ok).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });
});

import 'reflect-metadata';
import * as request from 'supertest';
import { Test } from '@nestjs/testing';
import {
  Controller,
  Get,
  INestApplication,
  Module,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IdempotencyInterceptor } from '../../src/common/interceptors/idempotency.interceptor';
import { EnvelopeInterceptor } from '../../src/common/interceptors/envelope.interceptor';
import { REPO } from '../../src/config/constants';
import { Idempotent } from '../../src/common/decorators/idempotent.decorator';
import type { IIdempotencyRepository, IdempotencyRecord } from '../../src/datasource/interfaces/idempotency.repository.interface';

// In-memory idempotency store for the test
class InMemIdempotencyRepo implements IIdempotencyRepository {
  private store = new Map<string, IdempotencyRecord>();

  async findByKey(key: string) {
    return this.store.get(key) ?? null;
  }

  async save(rec: Omit<IdempotencyRecord, 'id' | 'createdAt'>) {
    this.store.set(rec.keyValue, {
      id: `idem_${Math.random()}`,
      createdAt: new Date().toISOString(),
      ...rec,
    });
  }

  async findById() { return null; }
  async findOne() { return null; }
  async findMany() { return { rows: [], total: 0 }; }
  async create(e: Omit<IdempotencyRecord, 'id' | 'createdAt'> & { id?: string }) {
    return e as IdempotencyRecord;
  }
  async update(_id: string, _patch: Partial<IdempotencyRecord>) { return {} as IdempotencyRecord; }
  async softDelete() { return; }
}

let callCount = 0;

@Controller()
class TestController {
  @Idempotent()
  @Get('__idempotent')
  idempotentAction() {
    callCount++;
    return { callCount };
  }
}

@Module({
  controllers: [TestController],
})
class TestAppModule {}

describe('IdempotencyInterceptor unit', () => {
  let app: INestApplication;
  const repo = new InMemIdempotencyRepo();

  beforeAll(async () => {
    callCount = 0;

    const moduleRef = await Test.createTestingModule({
      imports: [TestAppModule],
    })
      .overrideProvider(REPO.IDEMPOTENCY)
      .useValue(repo)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalInterceptors(
      new EnvelopeInterceptor(),
      new IdempotencyInterceptor(new Reflector(), repo),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('first call with Idempotency-Key executes and stores response', async () => {
    const res = await request(app.getHttpServer())
      .get('/__idempotent')
      .set('Idempotency-Key', 'test-key-1');
    expect(res.status).toBe(200);
    expect(callCount).toBe(1);
  });

  it('second call with same Idempotency-Key replays stored snapshot without re-executing', async () => {
    const res = await request(app.getHttpServer())
      .get('/__idempotent')
      .set('Idempotency-Key', 'test-key-1');
    expect(res.status).toBe(200);
    // callCount must still be 1 — the handler was NOT called again
    expect(callCount).toBe(1);
    // The stored snapshot should have callCount: 1
    expect(res.body.data.callCount).toBe(1);
  });

  it('call without Idempotency-Key always executes', async () => {
    await request(app.getHttpServer()).get('/__idempotent');
    expect(callCount).toBe(2);
  });
});

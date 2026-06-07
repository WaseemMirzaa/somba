import 'reflect-metadata';
import { EnvelopeInterceptor } from '../../src/common/interceptors/envelope.interceptor';
import { ExecutionContext, CallHandler } from '@nestjs/common';
import { of } from 'rxjs';
import { firstValueFrom } from 'rxjs';

function makeCtx(): ExecutionContext {
  return {} as ExecutionContext;
}

function makeHandler(value: unknown): CallHandler {
  return { handle: () => of(value) };
}

describe('EnvelopeInterceptor unit', () => {
  let interceptor: EnvelopeInterceptor;

  beforeEach(() => {
    interceptor = new EnvelopeInterceptor();
  });

  it('wraps a plain payload as {ok:true,data}', async () => {
    const result = await firstValueFrom(
      interceptor.intercept(makeCtx(), makeHandler({ pong: true })),
    );
    expect(result).toEqual({ ok: true, data: { pong: true } });
  });

  it('wraps a list payload {data,meta} as {ok:true,data,meta}', async () => {
    const listPayload = {
      data: [{ id: '1' }, { id: '2' }],
      meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
    };
    const result = await firstValueFrom(
      interceptor.intercept(makeCtx(), makeHandler(listPayload)),
    );
    expect(result).toEqual({ ok: true, data: listPayload.data, meta: listPayload.meta });
  });

  it('passes through an already-errored {ok:false,...} envelope', async () => {
    const errorEnv = { ok: false, error: { code: 'INTERNAL', requestId: 'req_1' } };
    const result = await firstValueFrom(
      interceptor.intercept(makeCtx(), makeHandler(errorEnv)),
    );
    expect(result).toEqual(errorEnv);
  });

  it('wraps null as {ok:true,data:null}', async () => {
    const result = await firstValueFrom(
      interceptor.intercept(makeCtx(), makeHandler(null)),
    );
    expect(result).toEqual({ ok: true, data: null });
  });
});

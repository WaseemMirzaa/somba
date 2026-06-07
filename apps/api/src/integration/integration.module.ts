import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { INTEGRATION } from '../config/constants';
import type { Env } from '../config/env.validation';
import { MockSmsAdapter } from './mock/mock-sms.adapter';
import { MockEmailAdapter } from './mock/mock-email.adapter';
import { MockPushAdapter } from './mock/mock-push.adapter';
import { RealStubAdapter } from './real/real-stub.adapter';

@Global()
@Module({
  providers: [
    {
      provide: INTEGRATION.SMS,
      inject: [ConfigService],
      useFactory: (cfg: ConfigService<Env, true>) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockSmsAdapter()
          : new RealStubAdapter(),
    },
    {
      provide: INTEGRATION.EMAIL,
      inject: [ConfigService],
      useFactory: (cfg: ConfigService<Env, true>) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockEmailAdapter()
          : new RealStubAdapter(),
    },
    {
      provide: INTEGRATION.PUSH,
      inject: [ConfigService],
      useFactory: (cfg: ConfigService<Env, true>) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockPushAdapter()
          : new RealStubAdapter(),
    },
  ],
  exports: [INTEGRATION.SMS, INTEGRATION.EMAIL, INTEGRATION.PUSH],
})
export class IntegrationModule {}

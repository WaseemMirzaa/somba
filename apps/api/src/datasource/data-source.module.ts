import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { REPO } from '../config/constants';
import type { Env } from '../config/env.validation';
import { MockStore } from './mock/mock-store';
import { MockUserRepository } from './mock/mock-user.repository';
import { MockRefreshTokenRepository } from './mock/mock-refresh-token.repository';
import { MockOtpRepository } from './mock/mock-otp.repository';
import { MockSellerProfileRepository } from './mock/mock-seller-profile.repository';
import { MockAddressRepository } from './mock/mock-address.repository';
import { MockSubAdminPermRepository } from './mock/mock-sub-admin-perm.repository';
import { MockPlatformSettingRepository } from './mock/mock-platform-setting.repository';
import { MockAuditRepository } from './mock/mock-audit.repository';
import { MockIdempotencyRepository } from './mock/mock-idempotency.repository';
import { MockFxRateRepository } from './mock/mock-fx-rate.repository';
import { SqlStubRepository } from './sql/sql-stub.repository';

@Global()
@Module({
  providers: [
    MockStore,
    {
      provide: REPO.USER,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockUserRepository(store)
          : new SqlStubRepository('users'),
    },
    {
      provide: REPO.REFRESH_TOKEN,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockRefreshTokenRepository(store)
          : new SqlStubRepository('refresh_tokens'),
    },
    {
      provide: REPO.OTP,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockOtpRepository(store)
          : new SqlStubRepository('otp_codes'),
    },
    {
      provide: REPO.SELLER_PROFILE,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockSellerProfileRepository(store)
          : new SqlStubRepository('seller_profiles'),
    },
    {
      provide: REPO.ADDRESS,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockAddressRepository(store)
          : new SqlStubRepository('addresses'),
    },
    {
      provide: REPO.SUB_ADMIN_PERM,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockSubAdminPermRepository(store)
          : new SqlStubRepository('sub_admin_permissions'),
    },
    {
      provide: REPO.PLATFORM_SETTING,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockPlatformSettingRepository(store)
          : new SqlStubRepository('platform_settings'),
    },
    {
      provide: REPO.AUDIT,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockAuditRepository(store)
          : new SqlStubRepository('audit_logs'),
    },
    {
      provide: REPO.IDEMPOTENCY,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockIdempotencyRepository(store)
          : new SqlStubRepository('idempotency_keys'),
    },
    {
      provide: REPO.FX_RATE,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockFxRateRepository(store)
          : new SqlStubRepository('fx_rates'),
    },
  ],
  exports: [
    MockStore,
    REPO.USER,
    REPO.REFRESH_TOKEN,
    REPO.OTP,
    REPO.SELLER_PROFILE,
    REPO.ADDRESS,
    REPO.SUB_ADMIN_PERM,
    REPO.PLATFORM_SETTING,
    REPO.AUDIT,
    REPO.IDEMPOTENCY,
    REPO.FX_RATE,
  ],
})
export class DataSourceModule {}

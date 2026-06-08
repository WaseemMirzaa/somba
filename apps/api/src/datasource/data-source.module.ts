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
import { MockCategoryRepository } from './mock/mock-category.repository';
import { MockProductRepository } from './mock/mock-product.repository';
import { MockVariantRepository } from './mock/mock-variant.repository';
import { MockCartRepository } from './mock/mock-cart.repository';
import { MockCartItemRepository } from './mock/mock-cart-item.repository';
import { MockOrderRepository } from './mock/mock-order.repository';
import { MockOrderItemRepository } from './mock/mock-order-item.repository';
import { MockPaymentRepository } from './mock/mock-payment.repository';
import { MockPromoCodeRepository } from './mock/mock-promo-code.repository';
import { MockBannerRepository } from './mock/mock-banner.repository';
import { MockPromoRedemptionRepository } from './mock/mock-promo-redemption.repository';
import { MockZoneRepository } from './mock/mock-zone.repository';
import { MockWarehouseRepository } from './mock/mock-warehouse.repository';
import { MockDispatchBatchRepository } from './mock/mock-dispatch-batch.repository';
import { MockDeliveryTaskRepository } from './mock/mock-delivery-task.repository';
import { MockCodRemittanceRepository } from './mock/mock-cod-remittance.repository';
import { MockReturnRepository } from './mock/mock-return.repository';
import { MockRefundRepository } from './mock/mock-refund.repository';
import { MockRiderEarningRepository } from './mock/mock-rider-earning.repository';
import { MockSellerEarningRepository } from './mock/mock-seller-earning.repository';
import { MockNotificationRepository } from './mock/mock-notification.repository';
import { MockCommissionRepository } from './mock/mock-commission.repository';
import { MockPayoutRepository } from './mock/mock-payout.repository';
import { MockReviewRepository } from './mock/mock-review.repository';
import { MockWishlistRepository } from './mock/mock-wishlist.repository';
import { MockStoreFollowRepository } from './mock/mock-store-follow.repository';
import { MockDisputeRepository } from './mock/mock-dispute.repository';
import { MockRecentlyViewedRepository } from './mock/mock-recently-viewed.repository';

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
    {
      provide: REPO.CATEGORY,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockCategoryRepository(store)
          : new SqlStubRepository('categories'),
    },
    {
      provide: REPO.PRODUCT,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockProductRepository(store)
          : new SqlStubRepository('products'),
    },
    {
      provide: REPO.VARIANT,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockVariantRepository(store)
          : new SqlStubRepository('variants'),
    },
    {
      provide: REPO.CART,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockCartRepository(store)
          : new SqlStubRepository('carts'),
    },
    {
      provide: REPO.CART_ITEM,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockCartItemRepository(store)
          : new SqlStubRepository('cart_items'),
    },
    {
      provide: REPO.ORDER,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockOrderRepository(store)
          : new SqlStubRepository('orders'),
    },
    {
      provide: REPO.ORDER_ITEM,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockOrderItemRepository(store)
          : new SqlStubRepository('order_items'),
    },
    {
      provide: REPO.PAYMENT,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockPaymentRepository(store)
          : new SqlStubRepository('payments'),
    },
    {
      provide: REPO.PROMO_CODE,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockPromoCodeRepository(store)
          : new SqlStubRepository('promo_codes'),
    },
    {
      provide: REPO.PROMO_REDEMPTION,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockPromoRedemptionRepository(store)
          : new SqlStubRepository('promo_redemptions'),
    },
    {
      provide: REPO.BANNER,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockBannerRepository(store)
          : new SqlStubRepository('banners'),
    },
    // P3 fulfilment repos
    {
      provide: REPO.ZONE,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockZoneRepository(store)
          : new SqlStubRepository('zones'),
    },
    {
      provide: REPO.WAREHOUSE,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockWarehouseRepository(store)
          : new SqlStubRepository('warehouses'),
    },
    {
      provide: REPO.DISPATCH_BATCH,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockDispatchBatchRepository(store)
          : new SqlStubRepository('dispatch_batches'),
    },
    {
      provide: REPO.DELIVERY_TASK,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockDeliveryTaskRepository(store)
          : new SqlStubRepository('delivery_tasks'),
    },
    {
      provide: REPO.COD_REMITTANCE,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockCodRemittanceRepository(store)
          : new SqlStubRepository('cod_remittances'),
    },
    {
      provide: REPO.RETURN,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockReturnRepository(store)
          : new SqlStubRepository('returns'),
    },
    {
      provide: REPO.REFUND,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockRefundRepository(store)
          : new SqlStubRepository('refunds'),
    },
    {
      provide: REPO.RIDER_EARNING,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockRiderEarningRepository(store)
          : new SqlStubRepository('rider_earnings'),
    },
    {
      provide: REPO.SELLER_EARNING,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockSellerEarningRepository(store)
          : new SqlStubRepository('seller_earnings'),
    },
    {
      provide: REPO.NOTIFICATION,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockNotificationRepository(store)
          : new SqlStubRepository('notifications'),
    },
    // P4 finance repos
    {
      provide: REPO.COMMISSION,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockCommissionRepository(store)
          : new SqlStubRepository('commissions'),
    },
    {
      provide: REPO.PAYOUT,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockPayoutRepository(store)
          : new SqlStubRepository('payouts'),
    },
    {
      provide: REPO.REVIEW,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockReviewRepository(store)
          : new SqlStubRepository('reviews'),
    },
    {
      provide: REPO.WISHLIST,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockWishlistRepository(store)
          : new SqlStubRepository('wishlists'),
    },
    {
      provide: REPO.STORE_FOLLOW,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockStoreFollowRepository(store)
          : new SqlStubRepository('store_follows'),
    },
    {
      provide: REPO.DISPUTE,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockDisputeRepository(store)
          : new SqlStubRepository('disputes'),
    },
    {
      provide: REPO.RECENTLY_VIEWED,
      inject: [ConfigService, MockStore],
      useFactory: (cfg: ConfigService<Env, true>, store: MockStore) =>
        cfg.get('DATA_SOURCE_MODE', { infer: true }) === 'mock'
          ? new MockRecentlyViewedRepository(store)
          : new SqlStubRepository('recently_viewed'),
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
    REPO.CATEGORY,
    REPO.PRODUCT,
    REPO.VARIANT,
    REPO.CART,
    REPO.CART_ITEM,
    REPO.ORDER,
    REPO.ORDER_ITEM,
    REPO.PAYMENT,
    REPO.PROMO_CODE,
    REPO.PROMO_REDEMPTION,
    REPO.BANNER,
    // P3 fulfilment repos
    REPO.ZONE,
    REPO.WAREHOUSE,
    REPO.DISPATCH_BATCH,
    REPO.DELIVERY_TASK,
    REPO.COD_REMITTANCE,
    REPO.RETURN,
    REPO.REFUND,
    REPO.RIDER_EARNING,
    REPO.SELLER_EARNING,
    REPO.NOTIFICATION,
    // P4 finance repos
    REPO.COMMISSION,
    REPO.PAYOUT,
    REPO.REVIEW,
    REPO.WISHLIST,
    REPO.STORE_FOLLOW,
    REPO.DISPUTE,
    REPO.RECENTLY_VIEWED,
  ],
})
export class DataSourceModule {}

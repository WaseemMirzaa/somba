import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppConfigModule } from './config/app-config.module';
import { DataSourceModule } from './datasource/data-source.module';
import { IntegrationModule } from './integration/integration.module';
import { CommonModule } from './common/common.module';
import { ThrottlerModuleConfig } from './common/throttler.config';
import { SharedServicesModule } from './shared-services/shared-services.module';
import { SystemModule } from './domains/system/system.module';
import { AuthModule } from './domains/auth/auth.module';
import { AccountModule } from './domains/account/account.module';
import { CatalogueModule } from './domains/catalogue/catalogue.module';
import { CartModule } from './domains/cart/cart.module';
import { OrdersModule } from './domains/orders/orders.module';
import { PaymentsModule } from './domains/payments/payments.module';
import { NotificationModule } from './domains/notifications/notification.module';
import { FulfilmentModule } from './domains/fulfilment/fulfilment.module';
import { SellerModule } from './domains/seller/seller.module';
import { RiderModule } from './domains/rider/rider.module';
import { WarehouseModule } from './domains/warehouse/warehouse.module';
import { AdminModule } from './domains/admin/admin.module';
import { FinanceModule } from './domains/finance/finance.module';
import { ReviewModule } from './domains/reviews/review.module';
import { WishlistModule } from './domains/wishlist/wishlist.module';
import { StoreFollowModule } from './domains/store-follow/store-follow.module';
import { DisputeModule } from './domains/disputes/dispute.module';

@Module({
  imports: [
    AppConfigModule,
    ScheduleModule.forRoot(),
    ThrottlerModuleConfig,
    DataSourceModule,
    IntegrationModule,
    CommonModule,
    // SharedServicesModule (@Global): single owner of AUDIT_RECORDER; also
    // imported by CommonModule so AuditInterceptor gets the real AuditService.
    SharedServicesModule,
    SystemModule,
    AuthModule,
    AccountModule,
    CatalogueModule,
    CartModule,
    OrdersModule,
    PaymentsModule,
    // P3 fulfilment modules
    NotificationModule,
    FulfilmentModule,
    SellerModule,
    RiderModule,
    WarehouseModule,
    AdminModule,
    FinanceModule,
    ReviewModule,
    WishlistModule,
    StoreFollowModule,
    DisputeModule,
  ],
})
export class AppModule {}

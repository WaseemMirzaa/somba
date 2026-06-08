import { Module } from '@nestjs/common';
import { NotificationModule } from '../notifications/notification.module';
import { CodReconciliationService } from './cod-reconciliation.service';
import { CommissionService } from './commission.service';
import { SellerEarningService } from './seller-earning.service';
import { PayoutService } from './payout.service';
import { AnalyticsService } from './analytics.service';
import { FinanceController } from './finance.controller';
import { PayoutClearanceJob } from '../../jobs/payout-clearance.job';

@Module({
  imports: [NotificationModule],
  providers: [
    CodReconciliationService,
    CommissionService,
    SellerEarningService,
    PayoutService,
    AnalyticsService,
    PayoutClearanceJob,
  ],
  controllers: [FinanceController],
  exports: [CodReconciliationService, SellerEarningService, PayoutService, AnalyticsService],
})
export class FinanceModule {}

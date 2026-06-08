import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { SellerEarningService } from '../domains/finance/seller-earning.service';

@Injectable()
export class PayoutClearanceJob {
  private readonly logger = new Logger(PayoutClearanceJob.name);

  constructor(private readonly sellerEarnings: SellerEarningService) {}

  @Cron(CronExpression.EVERY_HOUR)
  async handleSweep(): Promise<void> {
    const { swept } = await this.sellerEarnings.sweepClearances(new Date());
    if (swept > 0) {
      this.logger.log(`Cleared ${swept} seller earning(s)`);
    }
  }
}

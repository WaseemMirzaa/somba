import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { OrdersService } from '../domains/orders/orders.service';

@Injectable()
export class ReservationSweepJob {
  private readonly logger = new Logger(ReservationSweepJob.name);

  constructor(private readonly ordersService: OrdersService) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async handleSweep(): Promise<void> {
    const count = await this.ordersService.sweepExpiredReservations();
    if (count > 0) {
      this.logger.log(`Cancelled ${count} expired reservation(s)`);
    }
  }
}

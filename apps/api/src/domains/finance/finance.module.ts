import { Module } from '@nestjs/common';
import { CodReconciliationService } from './cod-reconciliation.service';
import { NotificationModule } from '../notifications/notification.module';

@Module({
  imports: [NotificationModule],
  providers: [CodReconciliationService],
  exports: [CodReconciliationService],
})
export class FinanceModule {}

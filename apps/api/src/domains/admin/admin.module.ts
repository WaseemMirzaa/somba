import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { OrderEngineService } from '../../engine/order-engine.service';
import { FulfilmentModule } from '../fulfilment/fulfilment.module';
import { FinanceModule } from '../finance/finance.module';
import { DisputeModule } from '../disputes/dispute.module';
import { ReviewModule } from '../reviews/review.module';

@Module({
  imports: [FulfilmentModule, FinanceModule, DisputeModule, ReviewModule],
  controllers: [AdminController],
  providers: [AdminService, OrderEngineService],
  exports: [AdminService],
})
export class AdminModule {}

import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { OrderEngineService } from '../../engine/order-engine.service';
import { FulfilmentModule } from '../fulfilment/fulfilment.module';
import { FinanceModule } from '../finance/finance.module';

@Module({
  imports: [FulfilmentModule, FinanceModule],
  controllers: [AdminController],
  providers: [AdminService, OrderEngineService],
  exports: [AdminService],
})
export class AdminModule {}

import { Module } from '@nestjs/common';
import { RiderService } from './rider.service';
import { RiderController } from './rider.controller';
import { OrderEngineService } from '../../engine/order-engine.service';
import { FulfilmentModule } from '../fulfilment/fulfilment.module';
import { FinanceModule } from '../finance/finance.module';

@Module({
  imports: [FulfilmentModule, FinanceModule],
  providers: [RiderService, OrderEngineService],
  controllers: [RiderController],
  exports: [RiderService],
})
export class RiderModule {}

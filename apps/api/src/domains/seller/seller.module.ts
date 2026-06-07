import { Module } from '@nestjs/common';
import { SellerService } from './seller.service';
import { SellerController } from './seller.controller';
import { OrderEngineService } from '../../engine/order-engine.service';
import { FulfilmentModule } from '../fulfilment/fulfilment.module';

@Module({
  imports: [FulfilmentModule],
  providers: [SellerService, OrderEngineService],
  controllers: [SellerController],
  exports: [SellerService],
})
export class SellerModule {}

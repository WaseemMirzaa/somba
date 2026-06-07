import { Module } from '@nestjs/common';
import { WarehouseService } from './warehouse.service';
import { WarehouseController } from './warehouse.controller';
import { OrderEngineService } from '../../engine/order-engine.service';
import { FulfilmentModule } from '../fulfilment/fulfilment.module';

@Module({
  imports: [FulfilmentModule],
  controllers: [WarehouseController],
  providers: [WarehouseService, OrderEngineService],
  exports: [WarehouseService],
})
export class WarehouseModule {}

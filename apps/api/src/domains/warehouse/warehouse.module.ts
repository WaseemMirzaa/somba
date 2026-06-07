import { Module } from '@nestjs/common';
import { WarehouseService } from './warehouse.service';
import { WarehouseController } from './warehouse.controller';
import { OrderEngineService } from '../../engine/order-engine.service';
import { FulfilmentModule } from '../fulfilment/fulfilment.module';
import { NotificationModule } from '../notifications/notification.module';

@Module({
  imports: [FulfilmentModule, NotificationModule],
  controllers: [WarehouseController],
  providers: [WarehouseService, OrderEngineService],
  exports: [WarehouseService],
})
export class WarehouseModule {}

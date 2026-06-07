import { Module } from '@nestjs/common';
import { FulfilmentService } from './fulfilment.service';
import { RiderAssignmentService } from './rider-assignment.service';
import { ReturnService } from './return.service';
import { ReturnController } from './return.controller';
import { OrderEngineService } from '../../engine/order-engine.service';
import { NotificationModule } from '../notifications/notification.module';

@Module({
  imports: [NotificationModule],
  controllers: [ReturnController],
  providers: [FulfilmentService, RiderAssignmentService, ReturnService, OrderEngineService],
  exports: [FulfilmentService, RiderAssignmentService, ReturnService, NotificationModule],
})
export class FulfilmentModule {}

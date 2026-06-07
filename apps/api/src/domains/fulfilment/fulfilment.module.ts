import { Module } from '@nestjs/common';
import { FulfilmentService } from './fulfilment.service';
import { RiderAssignmentService } from './rider-assignment.service';
import { OrderEngineService } from '../../engine/order-engine.service';
import { NotificationModule } from '../notifications/notification.module';

@Module({
  imports: [NotificationModule],
  providers: [FulfilmentService, RiderAssignmentService, OrderEngineService],
  exports: [FulfilmentService, RiderAssignmentService, NotificationModule],
})
export class FulfilmentModule {}

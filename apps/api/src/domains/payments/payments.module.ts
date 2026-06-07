import { Module } from '@nestjs/common';
import { OrderEngineService } from '../../engine/order-engine.service';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';

@Module({
  providers: [PaymentsService, OrderEngineService],
  controllers: [PaymentsController],
})
export class PaymentsModule {}

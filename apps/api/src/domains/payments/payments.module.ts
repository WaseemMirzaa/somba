import { Module } from '@nestjs/common';
import { OrderEngineService } from '../../engine/order-engine.service';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { FulfilmentModule } from '../fulfilment/fulfilment.module';

@Module({
  imports: [FulfilmentModule],
  providers: [PaymentsService, OrderEngineService],
  controllers: [PaymentsController],
})
export class PaymentsModule {}

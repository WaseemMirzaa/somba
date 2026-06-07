import { Module } from '@nestjs/common';
import { CartModule } from '../cart/cart.module';
import { OrderEngineService } from '../../engine/order-engine.service';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import { ReservationSweepJob } from '../../jobs/reservation-sweep.job';

@Module({
  imports: [CartModule],
  providers: [OrdersService, OrderEngineService, ReservationSweepJob],
  controllers: [OrdersController],
  exports: [OrdersService],
})
export class OrdersModule {}

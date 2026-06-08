import { Module } from '@nestjs/common';
import { NotificationModule } from '../notifications/notification.module';
import { DisputeService } from './dispute.service';
import { DisputeController } from './dispute.controller';

@Module({
  imports: [NotificationModule],
  providers: [DisputeService],
  controllers: [DisputeController],
})
export class DisputeModule {}

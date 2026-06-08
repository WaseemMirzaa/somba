import { Module } from '@nestjs/common';
import { StoreFollowService } from './store-follow.service';
import { StoreFollowController } from './store-follow.controller';

@Module({
  providers: [StoreFollowService],
  controllers: [StoreFollowController],
})
export class StoreFollowModule {}

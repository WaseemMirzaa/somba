import { Controller, Post, Param } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  zFlagUnavailableReq,
  type FlagUnavailableReq,
  type PublicUser,
} from '@somba/contracts';
import { SellerService } from './seller.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZBody, ZParam } from '../../common/decorators/zod-param.decorator';
import { z } from 'zod';

@SkipThrottle({ auth: true, otp: true })
@Controller()
@Roles('seller')
export class SellerController {
  constructor(private readonly sellerService: SellerService) {}

  @Post('seller/order-items/:id/ready')
  markReady(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
  ) {
    return this.sellerService.markReady(user.id, params.id);
  }

  @Post('seller/order-items/:id/flag-unavailable')
  flagUnavailable(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(zFlagUnavailableReq) body: FlagUnavailableReq,
  ) {
    return this.sellerService.flagUnavailable(user.id, params.id, body.reason);
  }
}

import { Controller, Post, Delete, Param } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { zCxEmptyReq, type CxEmptyReq, type PublicUser } from '@somba/contracts';
import { StoreFollowService } from './store-follow.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZBody, ZParam } from '../../common/decorators/zod-param.decorator';
import { z } from 'zod';

@SkipThrottle({ auth: true, otp: true })
@Controller()
@Roles('buyer')
export class StoreFollowController {
  constructor(private readonly storeFollowService: StoreFollowService) {}

  @Post('stores/:slug/follow')
  follow(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ slug: z.string().min(1) })) params: { slug: string },
    @ZBody(zCxEmptyReq) _body: CxEmptyReq,
  ) {
    return this.storeFollowService.follow(user.id, params.slug);
  }

  @Delete('stores/:slug/follow')
  unfollow(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ slug: z.string().min(1) })) params: { slug: string },
  ) {
    return this.storeFollowService.unfollow(user.id, params.slug);
  }
}

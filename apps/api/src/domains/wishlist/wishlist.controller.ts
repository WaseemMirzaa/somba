import { Controller, Get, Post, Delete, Param } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { zWishlistReq, type WishlistReq, type PublicUser } from '@somba/contracts';
import { WishlistService } from './wishlist.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZBody, ZParam } from '../../common/decorators/zod-param.decorator';
import { z } from 'zod';

@SkipThrottle({ auth: true, otp: true })
@Controller()
@Roles('buyer')
export class WishlistController {
  constructor(private readonly wishlistService: WishlistService) {}

  @Post('wishlist')
  add(@CurrentUser() user: PublicUser, @ZBody(zWishlistReq) body: WishlistReq) {
    return this.wishlistService.add(user.id, body.variantId);
  }

  @Get('wishlist')
  list(@CurrentUser() user: PublicUser) {
    return this.wishlistService.list(user.id);
  }

  @Delete('wishlist/:variantId')
  remove(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ variantId: z.string().min(1) })) params: { variantId: string },
  ) {
    return this.wishlistService.remove(user.id, params.variantId);
  }
}

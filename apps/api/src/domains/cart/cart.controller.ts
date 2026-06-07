import { Controller, Get, Post, Put, Delete, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  zAddCartItemReq,
  zUpdateCartItemReq,
  zCartPromoReq,
  type AddCartItemReq,
  type UpdateCartItemReq,
  type CartPromoReq,
  type Locale,
  type PublicUser,
} from '@somba/contracts';
import { CartService } from './cart.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestLocale } from '../../common/decorators/request-locale.decorator';
import { ZBody, ZParam } from '../../common/decorators/zod-param.decorator';
import { z } from 'zod';

@SkipThrottle({ auth: true, otp: true })
@Controller()
@Roles('buyer')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get('cart')
  getCart(@CurrentUser() user: PublicUser, @RequestLocale() locale: Locale) {
    return this.cartService.getCart(user.id, locale);
  }

  @Post('cart')
  @HttpCode(HttpStatus.CREATED)
  addItem(
    @CurrentUser() user: PublicUser,
    @ZBody(zAddCartItemReq) body: AddCartItemReq,
    @RequestLocale() locale: Locale,
  ) {
    return this.cartService.addItem(user.id, body, locale);
  }

  @Put('cart/:itemId')
  updateItem(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ itemId: z.string().min(1) })) params: { itemId: string },
    @ZBody(zUpdateCartItemReq) body: UpdateCartItemReq,
    @RequestLocale() locale: Locale,
  ) {
    return this.cartService.updateItem(user.id, params.itemId, body, locale);
  }

  @Delete('cart/:itemId')
  removeItem(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ itemId: z.string().min(1) })) params: { itemId: string },
    @RequestLocale() locale: Locale,
  ) {
    return this.cartService.removeItem(user.id, params.itemId, locale);
  }

  @Post('cart/promo')
  applyPromo(
    @CurrentUser() user: PublicUser,
    @ZBody(zCartPromoReq) body: CartPromoReq,
    @RequestLocale() locale: Locale,
  ) {
    return this.cartService.applyPromo(user.id, body.code, locale);
  }

  @Delete('cart/promo')
  clearPromo(@CurrentUser() user: PublicUser, @RequestLocale() locale: Locale) {
    return this.cartService.clearPromo(user.id, locale);
  }
}

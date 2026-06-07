import { Controller, Get, Post, Param, Query } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { zCheckoutReq, type CheckoutReq, type Locale, type PublicUser } from '@somba/contracts';
import { OrdersService } from './orders.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestLocale } from '../../common/decorators/request-locale.decorator';
import { ZBody, ZParam } from '../../common/decorators/zod-param.decorator';
import { z } from 'zod';

@SkipThrottle({ auth: true, otp: true })
@Controller()
@Roles('buyer')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('checkout')
  checkout(
    @CurrentUser() user: PublicUser,
    @ZBody(zCheckoutReq) body: CheckoutReq,
    @RequestLocale() locale: Locale,
  ) {
    return this.ordersService.checkout(user.id, body, locale);
  }

  @Get('orders')
  listOrders(
    @CurrentUser() user: PublicUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @RequestLocale() locale?: Locale,
  ) {
    return this.ordersService.listOrders(
      user.id,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
      locale ?? 'fr',
    );
  }

  @Get('orders/:id')
  getOrder(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @RequestLocale() locale: Locale,
  ) {
    return this.ordersService.getOrder(user.id, params.id, locale);
  }
}

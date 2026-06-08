import { Controller, Get, Post, Query } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  zPayoutRequestReq,
  zSellerAnalyticsQuery,
  type PayoutRequestReq,
  type SellerAnalyticsQuery,
  type PublicUser,
} from '@somba/contracts';
import { PayoutService } from './payout.service';
import { SellerEarningService } from './seller-earning.service';
import { AnalyticsService } from './analytics.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZBody, ZQuery } from '../../common/decorators/zod-param.decorator';
import { Idempotent } from '../../common/decorators/idempotent.decorator';
import { Audit } from '../../common/decorators/audit.decorator';

@SkipThrottle({ auth: true, otp: true })
@Controller()
@Roles('seller')
export class FinanceController {
  constructor(
    private readonly payoutService: PayoutService,
    private readonly sellerEarningService: SellerEarningService,
    private readonly analyticsService: AnalyticsService,
  ) {}

  @Post('seller/payouts/request')
  @Idempotent()
  @Audit('request_payout', 'payout')
  requestPayout(
    @CurrentUser() user: PublicUser,
    @ZBody(zPayoutRequestReq) _body: PayoutRequestReq,
  ) {
    return this.payoutService.requestPayout(user.id);
  }

  @Get('seller/payouts')
  getPayouts(@CurrentUser() user: PublicUser) {
    return this.payoutService.getSellerPayouts(user.id);
  }

  @Get('seller/earnings')
  getEarnings(
    @CurrentUser() user: PublicUser,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.sellerEarningService.listForSeller(user.id, { status, page, limit });
  }

  @Get('seller/analytics')
  getAnalytics(
    @CurrentUser() user: PublicUser,
    @ZQuery(zSellerAnalyticsQuery) query: SellerAnalyticsQuery,
  ) {
    return this.analyticsService.sellerAnalytics(user.id, query);
  }
}

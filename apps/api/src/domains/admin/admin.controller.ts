import { Controller, Get, Post, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  zResolveReturnReq,
  zOverrideReq,
  zPayoutRejectReq,
  zAdminAnalyticsQuery,
  type ResolveReturnReq,
  type OverrideReq,
  type PayoutRejectReq,
  type AdminAnalyticsQuery,
  type PublicUser,
} from '@somba/contracts';
import { AdminService } from './admin.service';
import { Capabilities } from '../../common/decorators/capabilities.decorator';
import { Audit } from '../../common/decorators/audit.decorator';
import { Idempotent } from '../../common/decorators/idempotent.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZBody, ZParam, ZQuery } from '../../common/decorators/zod-param.decorator';
import { z } from 'zod';

@SkipThrottle({ auth: true, otp: true })
@Controller()
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  // ── Admin returns ───────────────────────────────────────────────────────────

  @Get('admin/returns')
  @Capabilities('authorise_refund')
  listReturns(
    @ZQuery(z.object({
      status: z.string().optional(),
      page: z.coerce.number().int().positive().optional(),
      limit: z.coerce.number().int().positive().optional(),
    }))
    query: { status?: string; page?: number; limit?: number },
  ) {
    return this.adminService.listReturns(query);
  }

  @Post('admin/returns/:id/resolve')
  @HttpCode(HttpStatus.OK)
  @Capabilities('authorise_refund')
  @Audit('resolve_return', 'return')
  resolveReturn(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(zResolveReturnReq) body: ResolveReturnReq,
  ) {
    return this.adminService.resolveReturn(user.id, params.id, body);
  }

  // ── Admin order override ────────────────────────────────────────────────────

  @Post('admin/orders/:id/override')
  @HttpCode(HttpStatus.OK)
  @Capabilities('manual_order_override')
  @Audit('order_override', 'order_item')
  overrideOrder(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(zOverrideReq) body: OverrideReq,
  ) {
    return this.adminService.overrideOrder(user.id, params.id, body);
  }

  // ── Admin COD remittances ───────────────────────────────────────────────────

  @Get('admin/payouts')
  @Capabilities('approve_payout')
  listPayouts(
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listPayouts({ status, page, limit });
  }

  @Post('admin/payouts/:id/approve')
  @HttpCode(HttpStatus.OK)
  @Capabilities('approve_payout')
  @Audit('approve_payout', 'payout')
  approvePayout(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
  ) {
    return this.adminService.approvePayout(user.id, params.id);
  }

  @Post('admin/payouts/:id/paid')
  @HttpCode(HttpStatus.OK)
  @Capabilities('approve_payout')
  @Idempotent()
  @Audit('pay_payout', 'payout')
  markPayoutPaid(@ZParam(z.object({ id: z.string().min(1) })) params: { id: string }) {
    return this.adminService.payPayout(params.id);
  }

  @Post('admin/payouts/:id/reject')
  @HttpCode(HttpStatus.OK)
  @Capabilities('approve_payout')
  @Audit('reject_payout', 'payout')
  rejectPayout(
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(zPayoutRejectReq) body: PayoutRejectReq,
  ) {
    return this.adminService.rejectPayout(params.id, body);
  }

  @Get('admin/analytics')
  @Capabilities('configure_settings')
  getAnalytics(@ZQuery(zAdminAnalyticsQuery) query: AdminAnalyticsQuery) {
    return this.adminService.getAnalytics(query);
  }

  @Get('admin/cod/remittances')
  @Capabilities('reconcile_cod')
  listCodRemittances(
    @ZQuery(z.object({
      status: z.string().optional(),
      page: z.coerce.number().int().positive().optional(),
      limit: z.coerce.number().int().positive().optional(),
    }))
    query: { status?: string; page?: number; limit?: number },
  ) {
    return this.adminService.listCodRemittances(query);
  }
}

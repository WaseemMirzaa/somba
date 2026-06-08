import { Controller, Get, Post, Put, Delete, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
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
  type ApprovalStatus,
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

  @Get('admin/sellers')
  @Capabilities('approve_seller')
  listSellers(@Query('status') status?: ApprovalStatus) {
    return this.adminService.listSellers(status);
  }

  @Post('admin/sellers/:id/approve')
  @HttpCode(HttpStatus.OK)
  @Capabilities('approve_seller')
  @Audit('approve_seller', 'seller_profile')
  approveSeller(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
  ) {
    return this.adminService.approveSeller(user.id, params.id);
  }

  @Post('admin/sellers/:id/reject')
  @HttpCode(HttpStatus.OK)
  @Capabilities('approve_seller')
  @Audit('reject_seller', 'seller_profile')
  rejectSeller(
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(z.object({ reason: z.string().min(1) })) body: { reason: string },
  ) {
    return this.adminService.rejectSeller(params.id, body.reason);
  }

  @Get('admin/users')
  @Capabilities('configure_settings')
  listUsers(
    @Query('role') role?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listUsers({ role, status, page, limit });
  }

  @Post('admin/users/:id/suspend')
  @HttpCode(HttpStatus.OK)
  @Capabilities('configure_settings')
  suspendUser(
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(z.object({ reason: z.string().min(1) })) body: { reason: string },
  ) {
    return this.adminService.suspendUser(params.id, body.reason);
  }

  @Post('admin/users/:id/unsuspend')
  @HttpCode(HttpStatus.OK)
  @Capabilities('configure_settings')
  unsuspendUser(@ZParam(z.object({ id: z.string().min(1) })) params: { id: string }) {
    return this.adminService.unsuspendUser(params.id);
  }

  @Post('admin/users/:id/ban')
  @HttpCode(HttpStatus.OK)
  @Capabilities('configure_settings')
  banUser(@ZParam(z.object({ id: z.string().min(1) })) params: { id: string }) {
    return this.adminService.banUser(params.id);
  }

  @Get('admin/settings')
  @Capabilities('configure_settings')
  listSettings() {
    return this.adminService.listSettings();
  }

  @Put('admin/settings/:key')
  @Capabilities('configure_settings')
  @Audit('update_setting', 'platform_setting')
  updateSetting(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ key: z.string().min(1) })) params: { key: string },
    @ZBody(z.object({ value: z.unknown() })) body: { value: unknown },
  ) {
    return this.adminService.updateSetting(user.id, params.key, body.value);
  }

  @Get('admin/promos')
  @Capabilities('manage_promos')
  listPromos() {
    return this.adminService.listPromos();
  }

  @Post('admin/promos')
  @Capabilities('manage_promos')
  createPromo(@ZBody(z.record(z.unknown())) body: Record<string, unknown>) {
    return this.adminService.createPromo(body as never);
  }

  @Put('admin/promos/:id')
  @Capabilities('manage_promos')
  updatePromo(
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(z.record(z.unknown())) body: Record<string, unknown>,
  ) {
    return this.adminService.updatePromo(params.id, body as never);
  }

  @Delete('admin/promos/:id')
  @HttpCode(HttpStatus.OK)
  @Capabilities('manage_promos')
  deletePromo(@ZParam(z.object({ id: z.string().min(1) })) params: { id: string }) {
    return this.adminService.deletePromo(params.id);
  }

  @Post('admin/categories')
  @Capabilities('manage_categories')
  createCategory(
    @ZBody(z.object({
      name: z.string().min(1),
      slug: z.string().min(1),
      parentId: z.string().optional(),
      icon: z.string().optional(),
    }))
    body: { name: string; slug: string; parentId?: string; icon?: string },
  ) {
    return this.adminService.createCategory({
      nameFr: body.name,
      nameEn: body.name,
      slug: body.slug,
      parentId: body.parentId,
      icon: body.icon,
    });
  }

  @Put('admin/categories/:id')
  @Capabilities('manage_categories')
  updateCategory(
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(z.record(z.unknown())) body: Record<string, unknown>,
  ) {
    return this.adminService.updateCategory(params.id, body as never);
  }

  @Delete('admin/categories/:id')
  @HttpCode(HttpStatus.OK)
  @Capabilities('manage_categories')
  deleteCategory(@ZParam(z.object({ id: z.string().min(1) })) params: { id: string }) {
    return this.adminService.deleteCategory(params.id);
  }

  @Get('admin/banners')
  @Capabilities('manage_banners')
  listBanners() {
    return this.adminService.listBanners();
  }

  @Post('admin/banners')
  @Capabilities('manage_banners')
  createBanner(@ZBody(z.record(z.unknown())) body: Record<string, unknown>) {
    return this.adminService.createBanner(body as never);
  }

  @Put('admin/banners/:id')
  @Capabilities('manage_banners')
  updateBanner(
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(z.record(z.unknown())) body: Record<string, unknown>,
  ) {
    return this.adminService.updateBanner(params.id, body as never);
  }

  @Delete('admin/banners/:id')
  @HttpCode(HttpStatus.OK)
  @Capabilities('manage_banners')
  deleteBanner(@ZParam(z.object({ id: z.string().min(1) })) params: { id: string }) {
    return this.adminService.deleteBanner(params.id);
  }

  @Get('admin/disputes')
  @Capabilities('resolve_dispute')
  listDisputes(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listDisputes({ page, limit });
  }

  @Post('admin/disputes/:id/resolve')
  @HttpCode(HttpStatus.OK)
  @Capabilities('resolve_dispute')
  resolveDispute(
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(z.object({ resolution: z.string().min(1) })) body: { resolution: string },
  ) {
    return this.adminService.resolveDispute(params.id, body.resolution);
  }

  @Get('admin/audit-log')
  @Capabilities('view_audit_log')
  listAuditLog(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listAuditLog({ page, limit });
  }

  @Get('admin/reviews')
  @Capabilities('takedown_review')
  listReviews(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listReviews({ page, limit });
  }

  @Post('admin/reviews/:id/hide')
  @HttpCode(HttpStatus.OK)
  @Capabilities('takedown_review')
  @Audit('hide_review', 'review')
  hideReview(@ZParam(z.object({ id: z.string().min(1) })) params: { id: string }) {
    return this.adminService.hideReview(params.id);
  }
}

import { Controller, Get, Post, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  zResolveReturnReq,
  zOverrideReq,
  type ResolveReturnReq,
  type OverrideReq,
  type PublicUser,
} from '@somba/contracts';
import { AdminService } from './admin.service';
import { Capabilities } from '../../common/decorators/capabilities.decorator';
import { Audit } from '../../common/decorators/audit.decorator';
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

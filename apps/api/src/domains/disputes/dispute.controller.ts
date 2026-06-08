import { Controller, Get, Post, Param, Query } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { zDisputeReq, type DisputeReq, type PublicUser } from '@somba/contracts';
import { DisputeService } from './dispute.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZBody, ZParam } from '../../common/decorators/zod-param.decorator';
import { z } from 'zod';

const zRespondReq = z.object({ message: z.string().min(1) });
type RespondReq = z.infer<typeof zRespondReq>;

@SkipThrottle({ auth: true, otp: true })
@Controller()
export class DisputeController {
  constructor(private readonly disputeService: DisputeService) {}

  // ── Buyer routes ──────────────────────────────────────────────────────

  @Post('disputes')
  @Roles('buyer')
  create(@CurrentUser() user: PublicUser, @ZBody(zDisputeReq) body: DisputeReq) {
    return this.disputeService.create(user.id, body);
  }

  @Get('disputes')
  @Roles('buyer')
  list(
    @CurrentUser() user: PublicUser,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.disputeService.list(user.id, { status, page, limit });
  }

  @Get('disputes/:id')
  @Roles('buyer')
  getOne(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
  ) {
    return this.disputeService.getOne(user.id, params.id);
  }

  // ── Seller routes ─────────────────────────────────────────────────────

  @Get('seller/disputes')
  @Roles('seller')
  listForSeller(
    @CurrentUser() user: PublicUser,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.disputeService.listForSeller(user.id, { status, page, limit });
  }

  @Post('seller/disputes/:id/respond')
  @Roles('seller')
  respond(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(zRespondReq) body: RespondReq,
  ) {
    return this.disputeService.respond(user.id, params.id, body.message);
  }
}

import { Controller, Get, Post, Param, Query } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { zDisputeReq, type DisputeReq, type PublicUser } from '@somba/contracts';
import { DisputeService } from './dispute.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZBody, ZParam } from '../../common/decorators/zod-param.decorator';
import { z } from 'zod';

@SkipThrottle({ auth: true, otp: true })
@Controller()
@Roles('buyer')
export class DisputeController {
  constructor(private readonly disputeService: DisputeService) {}

  @Post('disputes')
  create(@CurrentUser() user: PublicUser, @ZBody(zDisputeReq) body: DisputeReq) {
    return this.disputeService.create(user.id, body);
  }

  @Get('disputes')
  list(
    @CurrentUser() user: PublicUser,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.disputeService.list(user.id, { status, page, limit });
  }

  @Get('disputes/:id')
  getOne(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
  ) {
    return this.disputeService.getOne(user.id, params.id);
  }
}

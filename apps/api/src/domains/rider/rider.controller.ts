import { Controller, Get, Post, Put, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  zAvailabilityReq,
  zTaskStatusReq,
  zPodReq,
  zTaskFailReq,
  type AvailabilityReq,
  type TaskStatusReq,
  type PodReq,
  type TaskFailReq,
  type PublicUser,
} from '@somba/contracts';
import { RiderService } from './rider.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZBody, ZParam, ZQuery } from '../../common/decorators/zod-param.decorator';
import { Idempotent } from '../../common/decorators/idempotent.decorator';
import { z } from 'zod';

@SkipThrottle({ auth: true, otp: true })
@Controller()
@Roles('rider')
export class RiderController {
  constructor(private readonly riderService: RiderService) {}

  // ── STATIC routes FIRST (before any :id param routes) ──────────────────────

  @Put('rider/availability')
  setAvailability(
    @CurrentUser() user: PublicUser,
    @ZBody(zAvailabilityReq) body: AvailabilityReq,
  ) {
    return this.riderService.setAvailability(user.id, body.online);
  }

  @Get('rider/cod/summary')
  codSummary(@CurrentUser() user: PublicUser) {
    return this.riderService.codSummary(user.id);
  }

  @Get('rider/earnings')
  earnings(
    @CurrentUser() user: PublicUser,
    @ZQuery(z.object({ period: z.string().optional() })) query: { period?: string },
  ) {
    return this.riderService.earnings(user.id, query.period);
  }

  @Get('rider/tasks')
  listTasks(
    @CurrentUser() user: PublicUser,
    @ZQuery(z.object({ status: z.string().optional() })) query: { status?: string },
  ) {
    return this.riderService.listTasks(user.id, query.status);
  }

  // ── PARAM routes AFTER static ───────────────────────────────────────────────

  @Get('rider/tasks/:id')
  getTask(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
  ) {
    return this.riderService.getTask(user.id, params.id);
  }

  @Post('rider/tasks/:id/accept')
  @HttpCode(HttpStatus.OK)
  acceptTask(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
  ) {
    return this.riderService.acceptTask(user.id, params.id);
  }

  @Post('rider/tasks/:id/status')
  @HttpCode(HttpStatus.OK)
  updateStatus(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(zTaskStatusReq) body: TaskStatusReq,
  ) {
    return this.riderService.updateStatus(user.id, params.id, body.event);
  }

  @Post('rider/tasks/:id/pod')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  capturePod(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(zPodReq) body: PodReq,
  ) {
    return this.riderService.capturePod(user.id, params.id, body);
  }

  @Post('rider/tasks/:id/fail')
  @HttpCode(HttpStatus.OK)
  failTask(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(zTaskFailReq) body: TaskFailReq,
  ) {
    return this.riderService.failTask(user.id, params.id, body.reason);
  }
}

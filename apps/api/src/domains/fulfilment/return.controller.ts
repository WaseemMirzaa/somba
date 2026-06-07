import { Controller, Get, Post, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  zReturnReq,
  type ReturnReq,
  type PublicUser,
} from '@somba/contracts';
import { ReturnService } from './return.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZBody, ZParam } from '../../common/decorators/zod-param.decorator';
import { z } from 'zod';

@SkipThrottle({ auth: true, otp: true })
@Controller()
@Roles('buyer')
export class ReturnController {
  constructor(private readonly returnService: ReturnService) {}

  @Post('returns')
  @HttpCode(HttpStatus.CREATED)
  requestReturn(
    @CurrentUser() user: PublicUser,
    @ZBody(zReturnReq) body: ReturnReq,
  ) {
    return this.returnService.requestReturn(user.id, body);
  }

  @Get('returns/:id')
  getReturn(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
  ) {
    return this.returnService.getReturn(user.id, params.id);
  }
}

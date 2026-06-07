import { Controller, Post, Req } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { zPaymentReq, type PaymentReq, type PublicUser } from '@somba/contracts';
import { PaymentsService } from './payments.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZBody } from '../../common/decorators/zod-param.decorator';
import { Idempotent } from '../../common/decorators/idempotent.decorator';

@SkipThrottle({ auth: true, otp: true })
@Controller()
@Roles('buyer')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('payments')
  @Idempotent()
  pay(
    @CurrentUser() user: PublicUser,
    @ZBody(zPaymentReq) body: PaymentReq,
    @Req() req: Request,
  ) {
    const key = req.headers['idempotency-key'] as string | undefined;
    return this.paymentsService.pay(user.id, body, key);
  }
}

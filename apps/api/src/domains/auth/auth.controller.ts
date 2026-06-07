import {
  Controller,
  Post,
  UseGuards,
  HttpCode,
  HttpStatus,
  Body,
  Req,
} from '@nestjs/common';
import { Throttle, SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { Public } from '../../common/decorators/public.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { MustSetPasswordGuard } from '../../common/guards/must-set-password.guard';
import { ZBody } from '../../common/decorators/zod-param.decorator';
import {
  zRegisterReq,
  zLoginReq,
  zOtpVerifyReq,
  zOtpResendReq,
  zRefreshReq,
  zForgotReq,
  zResetReq,
  zFirstPasswordReq,
  type RegisterReq,
  type LoginReq,
  type OtpVerifyReq,
  type OtpResendReq,
  type RefreshReq,
  type ForgotReq,
  type ResetReq,
  type FirstPasswordReq,
} from '@somba/contracts';

@SkipThrottle({ auth: true, otp: true })
@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('/auth/register')
  @HttpCode(HttpStatus.CREATED)
  @SkipThrottle({ auth: false, otp: true })
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  register(@ZBody(zRegisterReq) body: RegisterReq) {
    return this.authService.register(body);
  }

  @Public()
  @Post('/auth/login')
  @HttpCode(HttpStatus.OK)
  @SkipThrottle({ auth: false, otp: true })
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  login(@ZBody(zLoginReq) body: LoginReq) {
    return this.authService.login(body);
  }

  @Public()
  @Post('/auth/otp/verify')
  @HttpCode(HttpStatus.OK)
  @SkipThrottle({ auth: true, otp: false })
  @Throttle({ otp: { limit: 8, ttl: 60_000 } })
  verifyOtp(@ZBody(zOtpVerifyReq) body: OtpVerifyReq) {
    return this.authService.verifyOtp(body);
  }

  @Public()
  @Post('/auth/otp/resend')
  @HttpCode(HttpStatus.OK)
  @SkipThrottle({ auth: true, otp: false })
  @Throttle({ otp: { limit: 8, ttl: 60_000 } })
  resendOtp(@ZBody(zOtpResendReq) body: OtpResendReq) {
    return this.authService.resendOtp(body);
  }

  @Public()
  @Post('/auth/refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@ZBody(zRefreshReq) body: RefreshReq) {
    return this.authService.refresh(body);
  }

  @Post('/auth/logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  logout(@Req() req: Request, @ZBody(zRefreshReq) body: RefreshReq) {
    const userId = req.user!.id;
    return this.authService.logout(userId, body.refreshToken);
  }

  @Public()
  @Post('/auth/password/forgot')
  @HttpCode(HttpStatus.OK)
  @SkipThrottle({ auth: true, otp: false })
  @Throttle({ otp: { limit: 8, ttl: 60_000 } })
  forgotPassword(@ZBody(zForgotReq) body: ForgotReq) {
    return this.authService.forgotPassword(body);
  }

  @Public()
  @Post('/auth/password/reset')
  @HttpCode(HttpStatus.OK)
  resetPassword(@ZBody(zResetReq) body: ResetReq) {
    return this.authService.resetPassword(body);
  }

  @Post('/auth/first-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, MustSetPasswordGuard)
  firstPassword(@Req() req: Request, @ZBody(zFirstPasswordReq) body: FirstPasswordReq) {
    const userId = req.user!.id;
    return this.authService.firstPassword(userId, body);
  }
}

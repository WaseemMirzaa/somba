import { Controller, Get, Post, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { zReviewReq, type ReviewReq, type PublicUser } from '@somba/contracts';
import { ReviewService } from './review.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZBody, ZParam } from '../../common/decorators/zod-param.decorator';
import { z } from 'zod';

@SkipThrottle({ auth: true, otp: true })
@Controller()
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  @Post('reviews')
  @Roles('buyer')
  @HttpCode(HttpStatus.CREATED)
  create(@CurrentUser() user: PublicUser, @ZBody(zReviewReq) body: ReviewReq) {
    return this.reviewService.create(user.id, body);
  }

  @Get('reviews')
  @Roles('buyer')
  listMine(
    @CurrentUser() user: PublicUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.reviewService.listMine(user.id, { page, limit });
  }

  @Public()
  @Get('products/:id/reviews')
  listForProduct(
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.reviewService.listForProduct(params.id, { page, limit });
  }
}

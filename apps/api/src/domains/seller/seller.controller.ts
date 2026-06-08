import { Controller, Get, Post, Put, Delete, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  zFlagUnavailableReq,
  type FlagUnavailableReq,
  type PublicUser,
  type Locale,
} from '@somba/contracts';
import { SellerService } from './seller.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestLocale } from '../../common/decorators/request-locale.decorator';
import { ZBody, ZParam } from '../../common/decorators/zod-param.decorator';
import { z } from 'zod';

const zProductUpsertReq = z.object({
  titleFr: z.string().min(1).optional(),
  titleEn: z.string().min(1).optional(),
  descriptionFr: z.string().optional(),
  descriptionEn: z.string().optional(),
  categoryId: z.string().min(1),
  basePrice: z.number().positive(),
  compareAtPrice: z.number().positive().nullable().optional(),
  sku: z.string().optional().nullable(),
  tags: z.array(z.string()).optional(),
  status: z.enum(['active', 'draft']).optional(),
});
type ProductUpsertReq = z.infer<typeof zProductUpsertReq>;

const zStorefrontUpdateReq = z.object({
  taglineFr: z.string().optional().nullable(),
  taglineEn: z.string().optional().nullable(),
  descriptionFr: z.string().optional().nullable(),
  descriptionEn: z.string().optional().nullable(),
  published: z.boolean().optional(),
});
type StorefrontUpdateReq = z.infer<typeof zStorefrontUpdateReq>;

@SkipThrottle({ auth: true, otp: true })
@Controller()
@Roles('seller')
export class SellerController {
  constructor(private readonly sellerService: SellerService) {}

  @Get('seller/orders')
  listOrders(
    @CurrentUser() user: PublicUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @RequestLocale() locale?: Locale,
  ) {
    return this.sellerService.listOrders(
      user.id,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
      locale ?? 'fr',
    );
  }

  @Post('seller/order-items/:id/ready')
  markReady(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
  ) {
    return this.sellerService.markReady(user.id, params.id);
  }

  @Post('seller/order-items/:id/flag-unavailable')
  flagUnavailable(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(zFlagUnavailableReq) body: FlagUnavailableReq,
  ) {
    return this.sellerService.flagUnavailable(user.id, params.id, body.reason);
  }

  // ── Products ───────────────────────────────────────────────────────────

  @Get('seller/products')
  listProducts(
    @CurrentUser() user: PublicUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @RequestLocale() locale?: Locale,
  ) {
    return this.sellerService.listProducts(
      user.id,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
      locale ?? 'fr',
    );
  }

  @Post('seller/products')
  @HttpCode(HttpStatus.CREATED)
  createProduct(
    @CurrentUser() user: PublicUser,
    @ZBody(zProductUpsertReq) body: ProductUpsertReq,
    @RequestLocale() locale?: Locale,
  ) {
    return this.sellerService.createProduct(user.id, body, locale ?? 'fr');
  }

  @Put('seller/products/:id')
  updateProduct(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(zProductUpsertReq) body: ProductUpsertReq,
    @RequestLocale() locale?: Locale,
  ) {
    return this.sellerService.updateProduct(user.id, params.id, body, locale ?? 'fr');
  }

  @Delete('seller/products/:id')
  @HttpCode(HttpStatus.OK)
  deleteProduct(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
  ) {
    return this.sellerService.deleteProduct(user.id, params.id);
  }

  // ── Storefront ─────────────────────────────────────────────────────────

  @Get('seller/storefront')
  getStorefront(@CurrentUser() user: PublicUser) {
    return this.sellerService.getStorefront(user.id);
  }

  @Put('seller/storefront')
  updateStorefront(
    @CurrentUser() user: PublicUser,
    @ZBody(zStorefrontUpdateReq) body: StorefrontUpdateReq,
  ) {
    return this.sellerService.updateStorefront(user.id, body);
  }
}

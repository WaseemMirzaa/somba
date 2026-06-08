import { Controller, Get, Param, Query } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { zProductListQuery } from '@somba/contracts';
import type { Locale, ProductListQuery } from '@somba/contracts';
import { Public } from '../../common/decorators/public.decorator';
import { RequestLocale } from '../../common/decorators/request-locale.decorator';
import { ZQuery, ZParam } from '../../common/decorators/zod-param.decorator';
import { CatalogueService } from './catalogue.service';
import { z } from 'zod';

@SkipThrottle({ auth: true, otp: true })
@Controller()
export class CatalogueController {
  constructor(private readonly catalogueService: CatalogueService) {}

  @Public()
  @Get('products')
  listProducts(
    @ZQuery(zProductListQuery) query: ProductListQuery,
    @RequestLocale() locale: Locale,
  ) {
    return this.catalogueService.listProducts(query, locale);
  }

  @Public()
  @Get('products/:id')
  getProduct(
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @RequestLocale() locale: Locale,
  ) {
    return this.catalogueService.getProduct(params.id, locale);
  }

  @Public()
  @Get('categories')
  listCategories(@RequestLocale() locale: Locale) {
    return this.catalogueService.listCategories(locale);
  }

  @Public()
  @Get('stores/:slug')
  getStore(
    @ZParam(z.object({ slug: z.string().min(1) })) params: { slug: string },
    @RequestLocale() locale: Locale,
  ) {
    return this.catalogueService.getStoreBySlug(params.slug, locale);
  }

  @Public()
  @Get('search')
  search(
    @Query('q') q: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @RequestLocale() locale?: Locale,
  ) {
    return this.catalogueService.search(
      q ?? '',
      locale ?? 'fr',
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
  }

  @Public()
  @Get('deals')
  listDeals(
    @RequestLocale() locale: Locale,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.catalogueService.listDeals(
      locale,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
  }

  @Public()
  @Get('home-feed')
  homeFeed(@RequestLocale() locale: Locale) {
    return this.catalogueService.homeFeed(locale);
  }
}

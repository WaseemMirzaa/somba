import {
  Controller,
  Get,
  Put,
  Post,
  Delete,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { PublicUser, Locale } from '@somba/contracts';
import {
  zUpdateMeReq,
  zSetLanguageReq,
  zAddressReq,
  type UpdateMeReq,
  type SetLanguageReq,
  type AddressReq,
  type Address,
  zRecentlyViewedReq,
  type RecentlyViewedReq,
} from '@somba/contracts';
import { AccountService } from './account.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZBody, ZParam } from '../../common/decorators/zod-param.decorator';
import type { PublicUser as PU } from '@somba/contracts';
import { z } from 'zod';

@SkipThrottle({ auth: true, otp: true })
@Controller()
@Roles('buyer', 'seller', 'rider', 'warehouse', 'sub_admin', 'super_admin')
export class AccountController {
  constructor(private readonly accountService: AccountService) {}

  /** GET /me */
  @Get('me')
  getMe(@CurrentUser() user: PU): Promise<PublicUser> {
    return this.accountService.getMe(user.id);
  }

  /** PUT /me */
  @Put('me')
  updateMe(
    @CurrentUser() user: PU,
    @ZBody(zUpdateMeReq) body: UpdateMeReq,
  ): Promise<PublicUser> {
    return this.accountService.updateMe(user.id, body);
  }

  /** PUT /me/language */
  @Put('me/language')
  setLanguage(
    @CurrentUser() user: PU,
    @ZBody(zSetLanguageReq) body: SetLanguageReq,
  ): Promise<{ language: Locale }> {
    return this.accountService.setLanguage(user.id, body);
  }

  /** GET /me/addresses */
  @Get('me/addresses')
  listAddresses(@CurrentUser() user: PU): Promise<Address[]> {
    return this.accountService.listAddresses(user.id);
  }

  /** POST /me/addresses */
  @Post('me/addresses')
  @HttpCode(HttpStatus.CREATED)
  createAddress(
    @CurrentUser() user: PU,
    @ZBody(zAddressReq) body: AddressReq,
  ): Promise<Address> {
    return this.accountService.createAddress(user.id, body);
  }

  /** PUT /me/addresses/:id */
  @Put('me/addresses/:id')
  updateAddress(
    @CurrentUser() user: PU,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(zAddressReq) body: AddressReq,
  ): Promise<Address> {
    return this.accountService.updateAddress(user.id, params.id, body);
  }

  /** DELETE /me — schedule account deletion (30-day recovery) */
  @Delete('me')
  @HttpCode(HttpStatus.OK)
  deleteMe(@CurrentUser() user: PU) {
    return this.accountService.deleteAccount(user.id);
  }

  /** POST /me/restore — cancel scheduled deletion */
  @Post('me/restore')
  @HttpCode(HttpStatus.OK)
  restoreMe(@CurrentUser() user: PU) {
    return this.accountService.restoreAccount(user.id);
  }

  /** POST /me/recently-viewed */
  @Post('me/recently-viewed')
  trackRecentlyViewed(
    @CurrentUser() user: PU,
    @ZBody(zRecentlyViewedReq) body: RecentlyViewedReq,
  ) {
    return this.accountService.trackRecentlyViewed(user.id, body);
  }

  /** GET /me/recently-viewed */
  @Get('me/recently-viewed')
  listRecentlyViewed(@CurrentUser() user: PU) {
    return this.accountService.listRecentlyViewed(user.id);
  }

  /** DELETE /me/addresses/:id */
  @Delete('me/addresses/:id')
  @HttpCode(HttpStatus.OK)
  deleteAddress(
    @CurrentUser() user: PU,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
  ): Promise<void> {
    return this.accountService.deleteAddress(user.id, params.id);
  }
}

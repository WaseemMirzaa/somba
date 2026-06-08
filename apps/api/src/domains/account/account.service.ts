import { Injectable, Inject } from '@nestjs/common';
import type { PublicUser, Locale } from '@somba/contracts';
import { ID_PREFIX } from '@somba/contracts';
import type { UpdateMeReq, SetLanguageReq, AddressReq, Address } from '@somba/contracts';
import { REPO } from '../../config/constants';
import type { IUserRepository, User } from '../../datasource/interfaces/user.repository.interface';
import type {
  IAddressRepository,
  Address as AddressRow,
} from '../../datasource/interfaces/address.repository.interface';
import type { IOrderRepository } from '../../datasource/interfaces/order.repository.interface';
import type { IRecentlyViewedRepository } from '../../datasource/interfaces/recently-viewed.repository.interface';
import type { RecentlyViewedReq } from '@somba/contracts';
import { AppError } from '../../utils/errors';
import { newId } from '../../utils/ids';

const OPEN_ORDER_STATUSES = new Set([
  'PENDING_PAYMENT',
  'PAID',
  'AUTO_PROCESSING',
  'AWAITING_SELLER_CONFIRMATION',
  'READY_FOR_PICKUP',
  'RIDER_ASSIGNED',
  'PICKED_UP',
  'AT_WAREHOUSE',
  'SORTED',
  'OUT_FOR_DELIVERY',
  'PARTIALLY_REFUNDED',
]);

@Injectable()
export class AccountService {
  constructor(
    @Inject(REPO.USER) private readonly userRepo: IUserRepository,
    @Inject(REPO.ADDRESS) private readonly addressRepo: IAddressRepository,
    @Inject(REPO.ORDER) private readonly orderRepo: IOrderRepository,
    @Inject(REPO.RECENTLY_VIEWED) private readonly recentlyViewedRepo: IRecentlyViewedRepository,
  ) {}

  // ─── Internal helpers ──────────────────────────────────────────────────────

  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
      phone: user.phone,
      status: user.status,
      language: user.language,
      emailVerified: user.emailVerified,
      phoneVerified: user.phoneVerified,
      mustSetPassword: user.mustSetPassword,
      createdAt: user.createdAt,
    };
  }

  // ─── Public methods ────────────────────────────────────────────────────────

  async getMe(userId: string): Promise<PublicUser> {
    const user = await this.userRepo.findById(userId);
    if (!user) throw new AppError('NOT_FOUND', 404);
    return this.toPublicUser(user);
  }

  async updateMe(userId: string, dto: UpdateMeReq): Promise<PublicUser> {
    if (dto.email) {
      const existing = await this.userRepo.findByIdentifier(dto.email);
      if (existing && existing.id !== userId) {
        throw new AppError('AUTH.EMAIL_TAKEN', 409);
      }
    }
    if (dto.phone) {
      const existing = await this.userRepo.findByIdentifier(dto.phone);
      if (existing && existing.id !== userId) {
        throw new AppError('AUTH.PHONE_TAKEN', 409);
      }
    }

    const updated = await this.userRepo.update(userId, dto as Partial<User>);
    return this.toPublicUser(updated);
  }

  async setLanguage(userId: string, dto: SetLanguageReq): Promise<{ language: Locale }> {
    await this.userRepo.update(userId, { language: dto.language } as Partial<User>);
    return { language: dto.language };
  }

  async listAddresses(userId: string): Promise<Address[]> {
    const result = await this.addressRepo.findMany(
      { userId } as Partial<AddressRow>,
      { limit: 100 },
    );
    return result.rows as unknown as Address[];
  }

  async createAddress(userId: string, dto: AddressReq): Promise<Address> {
    const existing = await this.addressRepo.findMany(
      { userId } as Partial<AddressRow>,
      { limit: 100 },
    );
    if (existing.total >= 10) {
      throw new AppError('ACCOUNT.MAX_ADDRESSES', 409);
    }

    // If isDefault, clear other defaults for this user
    if (dto.isDefault) {
      for (const addr of existing.rows) {
        if (addr.isDefault) {
          await this.addressRepo.update(addr.id, { isDefault: false } as Partial<AddressRow>);
        }
      }
    }

    const created = await this.addressRepo.create({
      id: newId(ID_PREFIX.address),
      userId,
      label: dto.label ?? null,
      recipient: dto.recipient,
      phone: dto.phone,
      city: dto.city,
      commune: dto.commune,
      street: dto.street,
      landmark: dto.landmark ?? null,
      geoLat: dto.geoLat,
      geoLong: dto.geoLong,
      zoneId: null, // zone resolution is P2/P3
      isDefault: dto.isDefault,
      deletedAt: null,
    } as Omit<AddressRow, 'id' | 'createdAt'> & { id: string });

    return created as unknown as Address;
  }

  async updateAddress(userId: string, addrId: string, dto: AddressReq): Promise<Address> {
    const addr = await this.addressRepo.findById(addrId);
    if (!addr || addr.userId !== userId) {
      throw new AppError('ACCOUNT.ADDRESS_NOT_FOUND', 404);
    }

    // If switching to default, clear other defaults for this user
    if (dto.isDefault && !addr.isDefault) {
      const all = await this.addressRepo.findMany(
        { userId } as Partial<AddressRow>,
        { limit: 100 },
      );
      for (const a of all.rows) {
        if (a.id !== addrId && a.isDefault) {
          await this.addressRepo.update(a.id, { isDefault: false } as Partial<AddressRow>);
        }
      }
    }

    const updated = await this.addressRepo.update(addrId, {
      label: dto.label ?? null,
      recipient: dto.recipient,
      phone: dto.phone,
      city: dto.city,
      commune: dto.commune,
      street: dto.street,
      landmark: dto.landmark ?? null,
      geoLat: dto.geoLat,
      geoLong: dto.geoLong,
      isDefault: dto.isDefault,
    } as Partial<AddressRow>);

    return updated as unknown as Address;
  }

  async deleteAddress(userId: string, addrId: string): Promise<void> {
    const addr = await this.addressRepo.findById(addrId);
    if (!addr || addr.userId !== userId) {
      throw new AppError('ACCOUNT.ADDRESS_NOT_FOUND', 404);
    }
    await this.addressRepo.softDelete(addrId);
  }

  async deleteAccount(userId: string): Promise<{ deleted: true; recoverUntil: string }> {
    const { rows } = await this.orderRepo.findByBuyerId(userId, { limit: 100 });
    const hasOpen = rows.some((o) => OPEN_ORDER_STATUSES.has(o.status));
    if (hasOpen) throw new AppError('ACCOUNT.OPEN_ORDERS', 409);

    const recoverUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await this.userRepo.update(userId, { recoverUntil } as Partial<User>);
    return { deleted: true, recoverUntil };
  }

  async restoreAccount(userId: string): Promise<{ restored: true }> {
    const user = await this.userRepo.findById(userId);
    if (!user?.recoverUntil) throw new AppError('ACCOUNT.NOT_PENDING_DELETION', 409);
    await this.userRepo.update(userId, { recoverUntil: null } as Partial<User>);
    return { restored: true };
  }

  async trackRecentlyViewed(userId: string, dto: RecentlyViewedReq) {
    const row = await this.recentlyViewedRepo.upsertView(userId, dto.productId);
    return { productId: row.productId, viewedAt: row.viewedAt };
  }

  async listRecentlyViewed(userId: string) {
    const rows = await this.recentlyViewedRepo.findByBuyer(userId);
    return { rows: rows.map((r) => ({ productId: r.productId, viewedAt: r.viewedAt })) };
  }
}

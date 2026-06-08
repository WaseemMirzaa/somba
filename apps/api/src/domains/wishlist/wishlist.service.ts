import { Injectable, Inject } from '@nestjs/common';
import type { WishlistItemDto } from '@somba/contracts';
import { REPO } from '../../config/constants';
import type { IWishlistRepository, Wishlist } from '../../datasource/interfaces/wishlist.repository.interface';
import type { IVariantRepository } from '../../datasource/interfaces/variant.repository.interface';
import { AppError } from '../../utils/errors';

@Injectable()
export class WishlistService {
  constructor(
    @Inject(REPO.WISHLIST) private readonly wishlistRepo: IWishlistRepository,
    @Inject(REPO.VARIANT) private readonly variantRepo: IVariantRepository,
  ) {}

  private toDto(w: Wishlist): WishlistItemDto {
    return { id: w.id, buyerId: w.buyerId, variantId: w.variantId, createdAt: w.createdAt };
  }

  async add(buyerId: string, variantId: string): Promise<WishlistItemDto> {
    const variant = await this.variantRepo.findById(variantId);
    if (!variant) throw new AppError('NOT_FOUND', 404);
    const existing = await this.wishlistRepo.findByBuyerAndVariant(buyerId, variantId);
    if (existing) return this.toDto(existing);
    const row = await this.wishlistRepo.create({ buyerId, variantId } as never);
    return this.toDto(row);
  }

  async remove(buyerId: string, variantId: string): Promise<{ removed: boolean }> {
    const existing = await this.wishlistRepo.findByBuyerAndVariant(buyerId, variantId);
    if (!existing) return { removed: false };
    await this.wishlistRepo.softDelete(existing.id);
    return { removed: true };
  }

  async list(buyerId: string): Promise<{ rows: WishlistItemDto[]; total: number }> {
    const rows = await this.wishlistRepo.findByBuyer(buyerId);
    return { rows: rows.map((r) => this.toDto(r)), total: rows.length };
  }
}

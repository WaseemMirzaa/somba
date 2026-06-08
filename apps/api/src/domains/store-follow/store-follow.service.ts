import { Injectable, Inject } from '@nestjs/common';
import type { StoreFollowDto } from '@somba/contracts';
import { REPO } from '../../config/constants';
import type { IStoreFollowRepository, StoreFollow } from '../../datasource/interfaces/store-follow.repository.interface';
import type { ISellerProfileRepository } from '../../datasource/interfaces/seller-profile.repository.interface';
import { AppError } from '../../utils/errors';

@Injectable()
export class StoreFollowService {
  constructor(
    @Inject(REPO.STORE_FOLLOW) private readonly followRepo: IStoreFollowRepository,
    @Inject(REPO.SELLER_PROFILE) private readonly sellerProfileRepo: ISellerProfileRepository,
  ) {}

  private toDto(f: StoreFollow): StoreFollowDto {
    return { id: f.id, buyerId: f.buyerId, sellerId: f.sellerId, createdAt: f.createdAt };
  }

  private async resolveSeller(slug: string): Promise<string> {
    const profile = await this.sellerProfileRepo.findOne({ slug } as never);
    if (!profile) throw new AppError('STORE.NOT_FOUND', 404);
    return profile.userId;
  }

  async follow(buyerId: string, slug: string): Promise<StoreFollowDto> {
    const sellerId = await this.resolveSeller(slug);
    const existing = await this.followRepo.findByBuyerAndSeller(buyerId, sellerId);
    if (existing) return this.toDto(existing);
    const row = await this.followRepo.create({ buyerId, sellerId } as never);
    return this.toDto(row);
  }

  async unfollow(buyerId: string, slug: string): Promise<{ following: boolean }> {
    const sellerId = await this.resolveSeller(slug);
    const existing = await this.followRepo.findByBuyerAndSeller(buyerId, sellerId);
    if (existing) await this.followRepo.softDelete(existing.id);
    return { following: false };
  }
}

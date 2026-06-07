import type { IBaseRepository } from './base.repository.interface';

export interface PromoRedemption {
  id: string;
  promoId: string;
  orderId: string;
  buyerId: string;
  redeemedAt: string;
  createdAt: string;
}

export interface IPromoRedemptionRepository extends IBaseRepository<PromoRedemption> {
  /** Count redemptions of a promo by a specific buyer. */
  countByPromoAndBuyer(promoId: string, buyerId: string): Promise<number>;
}

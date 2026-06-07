import type { IBaseRepository } from './base.repository.interface';

export interface SellerEarning {
  id: string;
  sellerId: string;
  orderItemId: string;
  gross: number;
  commission: number;
  net: number;
  status: string;
  codGated: boolean;
  clearedAt: string | null;
  payoutId: string | null;
  createdAt: string;
}

export interface ISellerEarningRepository extends IBaseRepository<SellerEarning> {
  findBySeller(sellerId: string): Promise<SellerEarning[]>;
  findByOrderItemId(orderItemId: string): Promise<SellerEarning[]>;
}

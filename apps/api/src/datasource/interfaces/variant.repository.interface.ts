import type { IBaseRepository } from './base.repository.interface';

export interface Variant {
  id: string;
  productId: string;
  optionValues: Record<string, string>;
  price: number;
  sku: string | null;
  stockQty: number;
  reservedQty: number;
  lowStockThreshold: number;
  createdAt: string;
}

export interface IVariantRepository extends IBaseRepository<Variant> {
  findByProductId(productId: string): Promise<Variant[]>;
}

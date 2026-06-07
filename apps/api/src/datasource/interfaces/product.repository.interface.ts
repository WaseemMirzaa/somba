import type { IBaseRepository } from './base.repository.interface';

export interface Product {
  id: string;
  sellerId: string;
  titleFr: string | null;
  titleEn: string | null;
  descriptionFr: string | null;
  descriptionEn: string | null;
  categoryId: string;
  basePrice: number;
  compareAtPrice: number | null;
  sku: string | null;
  barcode: string | null;
  weight: number | null;
  images: string[] | null;
  tags: string[] | null;
  status: string;
  createdAt: string;
  deletedAt: string | null;
}

export interface IProductRepository extends IBaseRepository<Product> {
  search(q: string, opts?: { page?: number; limit?: number; categoryId?: string }): Promise<{ rows: Product[]; total: number }>;
}

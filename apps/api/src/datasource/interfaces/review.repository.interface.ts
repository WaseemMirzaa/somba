import type { IBaseRepository } from './base.repository.interface';

export interface Review {
  id: string;
  productId: string;
  orderItemId: string;
  buyerId: string;
  rating: number;
  title: string | null;
  comment: string | null;
  photo: string | null;
  status: string;
  hiddenReason: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface IReviewRepository extends IBaseRepository<Review> {
  findByBuyer(buyerId: string): Promise<Review[]>;
  findByProduct(productId: string): Promise<Review[]>;
  findByOrderItemAndBuyer(orderItemId: string, buyerId: string): Promise<Review | null>;
}

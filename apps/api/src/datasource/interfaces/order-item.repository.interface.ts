import type { IBaseRepository } from './base.repository.interface';

export interface OrderItem {
  id: string;
  orderId: string;
  sellerId: string;
  variantId: string;
  productTitle: string;
  optionValues: Record<string, string> | null;
  qty: number;
  unitPrice: number;
  itemStatus: string;
  fulfilmentGroup: string;
  cancelReason: string | null;
  createdAt: string;
}

export interface IOrderItemRepository extends IBaseRepository<OrderItem> {
  findByOrderId(orderId: string): Promise<OrderItem[]>;
}

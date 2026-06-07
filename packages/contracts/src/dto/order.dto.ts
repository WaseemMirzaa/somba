import { z } from 'zod';
import { zCity } from '../enums';

export const zCheckoutReq = z.object({
  addressId: z.string().min(1),
  note: z.string().max(500).optional(),
  paymentProvider: z.enum(['stripe', 'airtel', 'cod']),
});

export type CheckoutReq = z.infer<typeof zCheckoutReq>;

export interface OrderItemDto {
  id: string;
  sellerId: string;
  variantId: string;
  productTitle: string;
  qty: number;
  unitPrice: number;
  itemStatus: string;
}

export interface OrderDto {
  id: string;
  status: string;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  currency: string;
  items: OrderItemDto[];
  addressSnapshot: Record<string, unknown>;
  createdAt: string;
  paymentProvider?: string;
  paymentStatus?: string;
  partialDelivery?: boolean;
}

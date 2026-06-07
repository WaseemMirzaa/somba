import { z } from 'zod';

export const zAddCartItemReq = z.object({
  variantId: z.string().min(1),
  qty: z.number().int().min(1).max(99),
});

export const zUpdateCartItemReq = z.object({
  qty: z.number().int().min(1).max(99),
});

export const zCartPromoReq = z.object({
  code: z.string().min(1).max(40),
});

export type AddCartItemReq = z.infer<typeof zAddCartItemReq>;
export type UpdateCartItemReq = z.infer<typeof zUpdateCartItemReq>;
export type CartPromoReq = z.infer<typeof zCartPromoReq>;

export interface CartItemDto {
  id: string;
  variantId: string;
  productId: string;
  title: string;
  sellerId: string;
  sellerName: string;
  optionValues: Record<string, string>;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export interface CartDto {
  id: string;
  items: CartItemDto[];
  subtotal: number;
  discount: number;
  promoCode: string | null;
  total: number;
}

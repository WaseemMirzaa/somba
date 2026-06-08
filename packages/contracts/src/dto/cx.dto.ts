import { z } from 'zod';

export const zOrderCancelReq = z.object({
  reason: z.string().max(255).optional(),
  itemIds: z.array(z.string().min(1)).optional(),
});
export type OrderCancelReq = z.infer<typeof zOrderCancelReq>;

export const zCxEmptyReq = z.object({}).strict();
export type CxEmptyReq = z.infer<typeof zCxEmptyReq>;

export const zReviewReq = z.object({
  productId: z.string().min(1),
  orderItemId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().max(160).optional(),
  comment: z.string().max(2000).optional(),
  photo: z.string().max(255).optional(),
});
export type ReviewReq = z.infer<typeof zReviewReq>;

export interface ReviewDto {
  id: string;
  productId: string;
  orderItemId: string;
  buyerId: string;
  rating: number;
  title: string | null;
  comment: string | null;
  photo: string | null;
  status: 'published' | 'hidden';
  createdAt: string;
}

export const zWishlistReq = z.object({ variantId: z.string().min(1) });
export type WishlistReq = z.infer<typeof zWishlistReq>;

export interface WishlistItemDto {
  id: string;
  buyerId: string;
  variantId: string;
  createdAt: string;
}

export interface StoreFollowDto {
  id: string;
  buyerId: string;
  sellerId: string;
  createdAt: string;
}

export const zDisputeReq = z.object({
  orderId: z.string().min(1),
  orderItemId: z.string().min(1).optional(),
  message: z.string().min(3).max(2000),
});
export type DisputeReq = z.infer<typeof zDisputeReq>;

export interface DisputeMessage {
  author: string;
  body: string;
  at: string;
}

export interface DisputeDto {
  id: string;
  orderId: string;
  orderItemId: string | null;
  buyerId: string;
  sellerId: string;
  status: 'open' | 'responded' | 'resolved';
  messages: DisputeMessage[];
  resolution: string | null;
  createdAt: string;
}

export const zRecentlyViewedReq = z.object({ productId: z.string().min(1) });
export type RecentlyViewedReq = z.infer<typeof zRecentlyViewedReq>;

export interface RecentlyViewedDto {
  productId: string;
  viewedAt: string;
}

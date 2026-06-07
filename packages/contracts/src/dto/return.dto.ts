import { z } from 'zod';
import { ORDER_STATUS } from '../enums';

// --- Request schemas ---

export const zReturnReq = z.object({
  orderItemId: z.string().min(1),
  reason: z.enum(['defective', 'wrong_item', 'not_as_described', 'other']),
  description: z.string().max(500).optional(),
  photo: z.string().optional(),
});
export type ReturnReq = z.infer<typeof zReturnReq>;

export const zResolveReturnReq = z.object({
  decision: z.enum(['approve', 'reject']),
  reason: z.string().max(255).optional(),
});
export type ResolveReturnReq = z.infer<typeof zResolveReturnReq>;

export const zDispositionReq = z.object({
  disposition: z.enum(['re_dispatch', 'return_to_seller', 'dispose']),
  conditionOk: z.boolean(),
});
export type DispositionReq = z.infer<typeof zDispositionReq>;

export const zOverrideReq = z.object({
  orderItemId: z.string().min(1),
  toStatus: z.enum(ORDER_STATUS),
  reason: z.string().min(3).max(255),
});
export type OverrideReq = z.infer<typeof zOverrideReq>;

// --- Response DTOs ---

export interface ReturnDto {
  id: string;
  orderId: string;
  orderItemId: string;
  reason: string;
  description: string | null;
  photo: string | null;
  status: string;
  disposition: string | null;
  adminReason: string | null;
  windowExpiresAt: string;
  createdAt: string;
}

export interface RefundDto {
  id: string;
  orderId: string;
  orderItemId: string | null;
  amount: number;
  reason: string | null;
  method: string;
  status: string;
  processedAt: string | null;
  createdAt: string;
}

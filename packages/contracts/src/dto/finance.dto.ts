import { z } from 'zod';

export const PAYOUT_STATUS = ['requested', 'approved', 'paid', 'rejected'] as const;
export type PayoutStatus = (typeof PAYOUT_STATUS)[number];

export const SELLER_EARNING_STATUS = ['pending', 'cleared', 'paid'] as const;
export type SellerEarningStatus = (typeof SELLER_EARNING_STATUS)[number];

export const zPayoutRequestReq = z.object({}).strict();
export type PayoutRequestReq = z.infer<typeof zPayoutRequestReq>;

export const zPayoutRejectReq = z.object({ reason: z.string().min(3).max(255) });
export type PayoutRejectReq = z.infer<typeof zPayoutRejectReq>;

export const zAdminAnalyticsQuery = z.object({
  period: z.enum(['day', 'week', 'month']).optional().default('month'),
  city: z.enum(['Kinshasa', 'Lubumbashi']).optional(),
});
export type AdminAnalyticsQuery = z.infer<typeof zAdminAnalyticsQuery>;

export const zSellerAnalyticsQuery = z.object({
  period: z.enum(['day', 'week', 'month']).optional().default('month'),
});
export type SellerAnalyticsQuery = z.infer<typeof zSellerAnalyticsQuery>;

export interface PayoutDto {
  id: string;
  sellerId: string;
  amount: number;
  fee: number;
  status: PayoutStatus;
  method: Record<string, unknown> | null;
  rejectReason: string | null;
  requestedAt: string;
  approvedBy: string | null;
  paidAt: string | null;
}

export interface SellerEarningDto {
  id: string;
  sellerId: string;
  orderItemId: string;
  gross: number;
  commission: number;
  net: number;
  status: SellerEarningStatus;
  codGated: boolean;
  clearedAt: string | null;
  payoutId: string | null;
  createdAt: string;
}

export interface SellerPayoutsDto {
  balance: { pending: number; cleared: number; requestable: number };
  payouts: PayoutDto[];
}

export interface SellerEarningsListDto {
  rows: SellerEarningDto[];
  total: number;
}

export interface AdminAnalyticsDto {
  period: 'day' | 'week' | 'month';
  city: 'Kinshasa' | 'Lubumbashi' | null;
  gmv: number;
  orderCount: number;
  commissionEarned: number;
  payoutsPaid: number;
  codOutstanding: number;
  byStatus: Record<string, number>;
}

export interface SellerAnalyticsDto {
  period: 'day' | 'week' | 'month';
  grossSales: number;
  commissionPaid: number;
  netEarned: number;
  itemsSold: number;
  pendingClearance: number;
  availableForPayout: number;
}

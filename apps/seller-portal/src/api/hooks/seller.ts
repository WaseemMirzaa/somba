import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../client';

interface SellerOrderItem {
  id: string;
  orderId: string;
  productTitle: string;
  variantTitle: string;
  qty: number;
  unitPrice: number;
  status: string;
  createdAt: string;
}

interface SellerOrdersDto {
  rows: SellerOrderItem[];
  total: number;
}

interface SellerAnalyticsDto {
  period: 'day' | 'week' | 'month';
  grossSales: number;
  commissionPaid: number;
  netEarned: number;
  itemsSold: number;
  pendingClearance: number;
  availableForPayout: number;
}

interface PayoutDto {
  id: string;
  sellerId: string;
  amount: number;
  fee: number;
  status: string;
  method: Record<string, unknown> | null;
  rejectReason: string | null;
  requestedAt: string;
  approvedBy: string | null;
  paidAt: string | null;
}

interface SellerPayoutsDto {
  balance: { pending: number; cleared: number; requestable: number };
  payouts: PayoutDto[];
}

export function useSellerOrders(page = 1, limit = 20) {
  return useQuery({
    queryKey: ['seller', 'orders', page, limit],
    queryFn: () => apiFetch<SellerOrdersDto>(`/seller/orders?page=${page}&limit=${limit}`),
  });
}

export function useSellerAnalytics(period: 'day' | 'week' | 'month' = 'month') {
  return useQuery({
    queryKey: ['seller', 'analytics', period],
    queryFn: () => apiFetch<SellerAnalyticsDto>(`/seller/analytics?period=${period}`),
  });
}

export function useSellerPayouts() {
  return useQuery({
    queryKey: ['seller', 'payouts'],
    queryFn: () => apiFetch<SellerPayoutsDto>('/seller/payouts'),
  });
}

export function useRequestPayout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch('/seller/payouts/request', { method: 'POST', body: {} }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['seller', 'payouts'] });
    },
  });
}

export function useMarkReady() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderItemId: string) =>
      apiFetch(`/seller/order-items/${orderItemId}/ready`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['seller', 'orders'] });
    },
  });
}

export function useFlagUnavailable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderItemId, reason }: { orderItemId: string; reason: string }) =>
      apiFetch(`/seller/order-items/${orderItemId}/flag-unavailable`, {
        method: 'POST',
        body: { reason },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['seller', 'orders'] });
    },
  });
}

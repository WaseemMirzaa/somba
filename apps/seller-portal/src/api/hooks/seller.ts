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

export interface SellerProductItem {
  id: string;
  title: string;
  basePrice: number;
  compareAtPrice: number | null;
  image: string | null;
  sellerId: string;
  sellerName: string;
  categoryId: string;
  rating: number | null;
  inStock: boolean;
}

interface SellerProductsDto {
  rows: SellerProductItem[];
  total: number;
}

export interface ProductUpsertBody {
  titleFr?: string;
  titleEn?: string;
  descriptionFr?: string;
  descriptionEn?: string;
  categoryId: string;
  basePrice: number;
  compareAtPrice?: number | null;
  sku?: string | null;
  tags?: string[];
  status?: 'active' | 'draft';
}

export interface SellerStorefrontDto {
  id: string;
  userId: string;
  businessName: string;
  ownerName: string;
  slug: string | null;
  logo: string | null;
  banner: string | null;
  descriptionFr: string | null;
  descriptionEn: string | null;
  taglineFr: string | null;
  taglineEn: string | null;
  approvalStatus: string;
  published: boolean;
  createdAt: string;
}

export interface StorefrontUpdateBody {
  taglineFr?: string | null;
  taglineEn?: string | null;
  descriptionFr?: string | null;
  descriptionEn?: string | null;
  published?: boolean;
}

export function useSellerOrders(page = 1, limit = 20, status?: string) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set('status', status);
  return useQuery({
    queryKey: ['seller', 'orders', page, limit, status],
    queryFn: () => apiFetch<SellerOrdersDto>(`/seller/orders?${params.toString()}`),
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

// ── Products ────────────────────────────────────────────────────────────

export function useSellerProducts(page = 1, limit = 20) {
  return useQuery({
    queryKey: ['seller', 'products', page, limit],
    queryFn: () => apiFetch<SellerProductsDto>(`/seller/products?page=${page}&limit=${limit}`),
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ProductUpsertBody) =>
      apiFetch<SellerProductItem>('/seller/products', { method: 'POST', body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['seller', 'products'] });
    },
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ProductUpsertBody }) =>
      apiFetch<SellerProductItem>(`/seller/products/${id}`, { method: 'PUT', body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['seller', 'products'] });
    },
  });
}

export function useDeleteProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/seller/products/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['seller', 'products'] });
    },
  });
}

// ── Earnings ─────────────────────────────────────────────────────────────

export interface SellerEarningItem {
  id: string;
  sellerId: string;
  orderItemId: string;
  gross: number;
  commission: number;
  net: number;
  status: 'pending' | 'cleared' | 'paid';
  codGated: boolean;
  clearedAt: string | null;
  payoutId: string | null;
  createdAt: string;
}

interface SellerEarningsDto {
  rows: SellerEarningItem[];
  total: number;
}

export function useSellerEarnings(status?: string, page = 1, limit = 20) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set('status', status);
  return useQuery({
    queryKey: ['seller', 'earnings', status, page, limit],
    queryFn: () => apiFetch<SellerEarningsDto>(`/seller/earnings?${params.toString()}`),
  });
}

// ── Disputes ─────────────────────────────────────────────────────────────

export interface DisputeMessage {
  author: string;
  body: string;
  at: string;
}

export interface SellerDisputeItem {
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

interface SellerDisputesDto {
  rows: SellerDisputeItem[];
  total: number;
}

export function useSellerDisputes(status?: string, page = 1, limit = 20) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set('status', status);
  return useQuery({
    queryKey: ['seller', 'disputes', status, page, limit],
    queryFn: () => apiFetch<SellerDisputesDto>(`/seller/disputes?${params.toString()}`),
  });
}

export function useRespondToDispute() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, message }: { id: string; message: string }) =>
      apiFetch<SellerDisputeItem>(`/seller/disputes/${id}/respond`, {
        method: 'POST',
        body: { message },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['seller', 'disputes'] });
    },
  });
}

// ── Storefront ──────────────────────────────────────────────────────────

export function useSellerStorefront() {
  return useQuery({
    queryKey: ['seller', 'storefront'],
    queryFn: () => apiFetch<SellerStorefrontDto>('/seller/storefront'),
  });
}

export function useUpdateStorefront() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: StorefrontUpdateBody) =>
      apiFetch<SellerStorefrontDto>('/seller/storefront', { method: 'PUT', body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['seller', 'storefront'] });
    },
  });
}

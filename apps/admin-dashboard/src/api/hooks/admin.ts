import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  PayoutDto,
  PayoutRejectReq,
  ReturnDto,
  ResolveReturnReq,
  CodRemittanceDto,
  AdminAnalyticsDto,
  AdminAnalyticsQuery,
  CategoryDto,
  PublicUser,
  ApprovalStatus,
} from '@somba/contracts';
import { apiFetch } from '../client';

// ── Local DTOs for P9 screens ────────────────────────────────────────────────

export interface SellerProfileDto {
  id: string;
  userId: string;
  businessName: string;
  ownerName: string;
  businessType: string | null;
  contactPhone: string;
  city: string;
  address: string;
  approvalStatus: ApprovalStatus;
  rejectionReason: string | null;
  published: boolean;
  createdAt: string;
}

export interface PlatformSettingDto {
  id: string;
  settingKey: string;
  value: unknown;
  updatedBy: string;
  updatedAt: string;
}

export interface PromoCodeDto {
  id: string;
  code: string;
  labelFr: string;
  labelEn: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrder: number | null;
  usageLimit: number | null;
  perUserLimit: number | null;
  usedCount: number;
  scope: string;
  startAt: string | null;
  endAt: string | null;
  active: boolean;
  createdAt: string;
}

export interface BannerDto {
  id: string;
  image: string;
  titleFr: string | null;
  titleEn: string | null;
  linkTarget: string | null;
  position: number;
  startAt: string | null;
  endAt: string | null;
  active: boolean;
  createdAt: string;
}

export function usePayouts(status?: string, page?: number, limit?: number) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (page) params.set('page', page.toString());
  if (limit) params.set('limit', limit.toString());
  const query = params.toString() ? `?${params.toString()}` : '';
  
  return useQuery({
    queryKey: ['admin', 'payouts', status, page, limit],
    queryFn: () => apiFetch<{ rows: PayoutDto[]; total: number }>(`/admin/payouts${query}`),
  });
}

export function useApprovePayout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/payouts/${id}/approve`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'payouts'] });
    },
  });
}

export function useMarkPayoutPaid() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/payouts/${id}/paid`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'payouts'] });
    },
  });
}

export function useRejectPayout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: PayoutRejectReq }) =>
      apiFetch(`/admin/payouts/${id}/reject`, { method: 'POST', body: data }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'payouts'] });
    },
  });
}

export function useReturns(status?: string, page?: number, limit?: number) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (page) params.set('page', page.toString());
  if (limit) params.set('limit', limit.toString());
  const query = params.toString() ? `?${params.toString()}` : '';
  
  return useQuery({
    queryKey: ['admin', 'returns', status, page, limit],
    queryFn: () => apiFetch<{ rows: ReturnDto[]; total: number }>(`/admin/returns${query}`),
  });
}

export function useResolveReturn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ResolveReturnReq }) =>
      apiFetch(`/admin/returns/${id}/resolve`, { method: 'POST', body: data }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'returns'] });
    },
  });
}

export function useAnalytics(query: AdminAnalyticsQuery) {
  const params = new URLSearchParams();
  if (query.period) params.set('period', query.period);
  if (query.city) params.set('city', query.city);
  const queryString = params.toString() ? `?${params.toString()}` : '';
  
  return useQuery({
    queryKey: ['admin', 'analytics', query.period, query.city],
    queryFn: () => apiFetch<AdminAnalyticsDto>(`/admin/analytics${queryString}`),
  });
}

export function useCodRemittances(status?: string, page?: number, limit?: number) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (page) params.set('page', page.toString());
  if (limit) params.set('limit', limit.toString());
  const query = params.toString() ? `?${params.toString()}` : '';
  
  return useQuery({
    queryKey: ['admin', 'cod-remittances', status, page, limit],
    queryFn: () => apiFetch<{ rows: CodRemittanceDto[]; total: number }>(`/admin/cod/remittances${query}`),
  });
}

// ── Seller approval queue ────────────────────────────────────────────────────

export function useSellerQueue(status?: ApprovalStatus) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  const query = params.toString() ? `?${params.toString()}` : '';
  return useQuery({
    queryKey: ['admin', 'sellers', status],
    queryFn: () => apiFetch<{ rows: SellerProfileDto[]; total: number }>(`/admin/sellers${query}`),
  });
}

export function useApproveSeller() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/sellers/${id}/approve`, { method: 'POST' }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'sellers'] }); },
  });
}

export function useRejectSeller() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch(`/admin/sellers/${id}/reject`, { method: 'POST', body: { reason } }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'sellers'] }); },
  });
}

// ── Platform settings ────────────────────────────────────────────────────────

export function usePlatformSettings() {
  return useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => apiFetch<PlatformSettingDto[]>('/admin/settings'),
  });
}

export function useUpdateSetting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, value }: { key: string; value: unknown }) =>
      apiFetch(`/admin/settings/${key}`, { method: 'PUT', body: { value } }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] }); },
  });
}

// ── Promo codes ──────────────────────────────────────────────────────────────

export function usePromos() {
  return useQuery({
    queryKey: ['admin', 'promos'],
    queryFn: () => apiFetch<{ rows: PromoCodeDto[]; total: number }>('/admin/promos'),
  });
}

export function useCreatePromo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Omit<PromoCodeDto, 'id' | 'usedCount' | 'createdAt'>) =>
      apiFetch<PromoCodeDto>('/admin/promos', { method: 'POST', body: data }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'promos'] }); },
  });
}

export function useTogglePromo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      apiFetch(`/admin/promos/${id}`, { method: 'PUT', body: { active } }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'promos'] }); },
  });
}

export function useDeletePromo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/promos/${id}`, { method: 'DELETE' }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'promos'] }); },
  });
}

// ── Categories (admin) ───────────────────────────────────────────────────────

export function useAdminCategories() {
  return useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: () => apiFetch<CategoryDto[]>('/categories'),
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; slug: string; parentId?: string; icon?: string }) =>
      apiFetch<CategoryDto>('/admin/categories', { method: 'POST', body: data }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] }); },
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<CategoryDto> }) =>
      apiFetch<CategoryDto>(`/admin/categories/${id}`, { method: 'PUT', body: data }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] }); },
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/categories/${id}`, { method: 'DELETE' }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] }); },
  });
}

// ── Banners ──────────────────────────────────────────────────────────────────

export function useAdminBanners() {
  return useQuery({
    queryKey: ['admin', 'banners'],
    queryFn: () => apiFetch<BannerDto[]>('/admin/banners'),
  });
}

export function useCreateBanner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Omit<BannerDto, 'id' | 'createdAt'>) =>
      apiFetch<BannerDto>('/admin/banners', { method: 'POST', body: data }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'banners'] }); },
  });
}

export function useToggleBanner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      apiFetch(`/admin/banners/${id}`, { method: 'PUT', body: { active } }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'banners'] }); },
  });
}

export function useDeleteBanner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/banners/${id}`, { method: 'DELETE' }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'banners'] }); },
  });
}

// ── Users ────────────────────────────────────────────────────────────────────

export function useAdminUsers(role?: string, status?: string, page?: number) {
  const params = new URLSearchParams();
  if (role) params.set('role', role);
  if (status) params.set('status', status);
  if (page) params.set('page', page.toString());
  const query = params.toString() ? `?${params.toString()}` : '';
  return useQuery({
    queryKey: ['admin', 'users', role, status, page],
    queryFn: () => apiFetch<{ rows: PublicUser[]; total: number }>(`/admin/users${query}`),
  });
}

export function useSuspendUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch(`/admin/users/${id}/suspend`, { method: 'POST', body: { reason } }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }); },
  });
}

export function useUnsuspendUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/users/${id}/unsuspend`, { method: 'POST' }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }); },
  });
}

export function useBanUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/users/${id}/ban`, { method: 'POST' }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }); },
  });
}

// ── Order override ───────────────────────────────────────────────────────────

export function useOverrideOrder() {
  return useMutation({
    mutationFn: ({
      orderId,
      data,
    }: {
      orderId: string;
      data: { orderItemId: string; toStatus: string; reason: string };
    }) => apiFetch(`/admin/orders/${orderId}/override`, { method: 'POST', body: data }),
  });
}

// ── Disputes ─────────────────────────────────────────────────────────────────

export interface DisputeDto {
  id: string;
  orderId: string;
  type: string;
  status: 'open' | 'resolved' | 'closed';
  buyerId: string;
  sellerId: string;
  resolution: string | null;
  createdAt: string;
  updatedAt: string;
}

export function useAdminDisputes(page?: number) {
  const params = new URLSearchParams();
  if (page) params.set('page', page.toString());
  const query = params.toString() ? `?${params.toString()}` : '';
  return useQuery({
    queryKey: ['admin', 'disputes', page],
    queryFn: () => apiFetch<{ rows: DisputeDto[]; total: number }>(`/admin/disputes${query}`),
  });
}

export function useResolveDispute() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, resolution }: { id: string; resolution: string }) =>
      apiFetch(`/admin/disputes/${id}/resolve`, { method: 'POST', body: { resolution } }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'disputes'] }); },
  });
}

// ── Audit log ────────────────────────────────────────────────────────────────

export interface AuditLogEntryDto {
  id: string;
  actor: string;
  action: string;
  entity: string;
  entityId: string;
  meta: Record<string, unknown> | null;
  createdAt: string;
}

export function useAuditLog(page?: number, limit = 50) {
  const params = new URLSearchParams();
  if (page) params.set('page', page.toString());
  params.set('limit', limit.toString());
  const query = `?${params.toString()}`;
  return useQuery({
    queryKey: ['admin', 'audit-log', page, limit],
    queryFn: () => apiFetch<{ rows: AuditLogEntryDto[]; total: number }>(`/admin/audit-log${query}`),
  });
}

// ── Reviews ──────────────────────────────────────────────────────────────────

export interface ReviewDto {
  id: string;
  productId: string;
  productName: string;
  buyerId: string;
  buyerName: string;
  rating: number;
  body: string;
  hidden: boolean;
  createdAt: string;
}

export function useAdminReviews(page?: number) {
  const params = new URLSearchParams();
  if (page) params.set('page', page.toString());
  const query = params.toString() ? `?${params.toString()}` : '';
  return useQuery({
    queryKey: ['admin', 'reviews', page],
    queryFn: () => apiFetch<{ rows: ReviewDto[]; total: number }>(`/admin/reviews${query}`),
  });
}

export function useHideReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/reviews/${id}/hide`, { method: 'POST' }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'reviews'] }); },
  });
}

// ── Config ───────────────────────────────────────────────────────────────────

export interface ConfigDto {
  mode: 'mock' | 'live';
  version?: string;
}

export function useConfig() {
  return useQuery({
    queryKey: ['config'],
    queryFn: () => apiFetch<ConfigDto>('/config', { auth: false }),
    staleTime: 60_000,
  });
}

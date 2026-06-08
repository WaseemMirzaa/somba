import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  InboundItemDto,
  DispatchBatchDto,
  WarehouseDashboardDto,
  ReceiveReq,
  SortReq,
  CreateBatchReq,
  ReassignReq,
  DispositionReq,
  CreateRemittanceReq,
  ReconcileReq,
  ReturnDto,
  CodRemittanceDto,
} from '@somba/contracts';
import { apiFetch } from '../client';

// --- QUERIES ---

export function useInbound(page = 1, limit = 50) {
  return useQuery<InboundItemDto[]>({
    queryKey: ['warehouse', 'inbound', page, limit],
    queryFn: () =>
      apiFetch<InboundItemDto[]>(`/warehouse/inbound?page=${page}&limit=${limit}`),
  });
}

export function useWarehouseReturns(page = 1, limit = 50) {
  return useQuery<ReturnDto[]>({
    queryKey: ['warehouse', 'returns', page, limit],
    queryFn: () =>
      apiFetch<ReturnDto[]>(`/warehouse/returns?page=${page}&limit=${limit}`),
  });
}

export function useCodRemittances(status?: string, page = 1, limit = 50) {
  return useQuery<CodRemittanceDto[]>({
    queryKey: ['warehouse', 'cod', status ?? 'all', page, limit],
    queryFn: () =>
      apiFetch<CodRemittanceDto[]>(
        `/warehouse/cod/remittances?${status ? `status=${status}&` : ''}page=${page}&limit=${limit}`,
      ),
  });
}

export function useDashboard() {
  return useQuery<WarehouseDashboardDto>({
    queryKey: ['warehouse', 'dashboard'],
    queryFn: () => apiFetch<WarehouseDashboardDto>('/warehouse/dashboard'),
  });
}

// --- MUTATIONS ---

export function useReceive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ReceiveReq) =>
      apiFetch<unknown>('/warehouse/receive', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['warehouse', 'inbound'] }),
  });
}

export function useSort() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: SortReq) =>
      apiFetch<unknown>('/warehouse/sort', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['warehouse', 'inbound'] }),
  });
}

export function useCreateBatch() {
  return useMutation({
    mutationFn: (body: CreateBatchReq) =>
      apiFetch<DispatchBatchDto>('/warehouse/batches', { method: 'POST', body }),
  });
}

export function useDispatchBatch() {
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<DispatchBatchDto>(`/warehouse/batches/${id}/dispatch`, { method: 'POST' }),
  });
}

export function useReassignRider() {
  return useMutation({
    mutationFn: ({ id, riderId }: { id: string; riderId: string }) =>
      apiFetch<DispatchBatchDto>(`/warehouse/batches/${id}/reassign-rider`, {
        method: 'POST',
        body: { riderId } satisfies ReassignReq,
      }),
  });
}

export function useDisposition() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: DispositionReq }) =>
      apiFetch<unknown>(`/warehouse/returns/${id}/disposition`, { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['warehouse', 'returns'] }),
  });
}

export function useCreateRemittance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateRemittanceReq) =>
      apiFetch<CodRemittanceDto>('/warehouse/cod/remittances', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['warehouse', 'cod'] }),
  });
}

export function useReconcileCod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ReconcileReq }) =>
      apiFetch<CodRemittanceDto>(`/warehouse/cod/remittances/${id}/reconcile`, {
        method: 'POST',
        body,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['warehouse', 'cod'] }),
  });
}

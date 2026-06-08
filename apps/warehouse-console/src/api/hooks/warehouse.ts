import { useQuery, useMutation } from '@tanstack/react-query';
import type {
  InboundItemDto,
  DispatchBatchDto,
  WarehouseDashboardDto,
  ReceiveReq,
  CreateBatchReq,
} from '@somba/contracts';
import { apiFetch } from '../client';

export function useInbound(page = 1, limit = 20) {
  return useQuery<InboundItemDto[]>({
    queryKey: ['warehouse', 'inbound', page, limit],
    queryFn: () => apiFetch<InboundItemDto[]>(`/warehouse/inbound?page=${page}&limit=${limit}`),
  });
}

export function useReceive() {
  return useMutation({
    mutationFn: (body: ReceiveReq) => apiFetch('/warehouse/receive', { method: 'POST', body }),
  });
}

export function useCreateBatch() {
  return useMutation({
    mutationFn: (body: CreateBatchReq) => apiFetch<DispatchBatchDto>('/warehouse/batches', { method: 'POST', body }),
  });
}

export function useDispatchBatch() {
  return useMutation({
    mutationFn: (batchId: string) => apiFetch<DispatchBatchDto>(`/warehouse/batches/${batchId}/dispatch`, { method: 'POST' }),
  });
}

export function useDashboard() {
  return useQuery<WarehouseDashboardDto>({
    queryKey: ['warehouse', 'dashboard'],
    queryFn: () => apiFetch<WarehouseDashboardDto>('/warehouse/dashboard'),
  });
}

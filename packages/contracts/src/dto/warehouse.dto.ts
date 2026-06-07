import { z } from 'zod';
import type { RiderTaskDto } from './rider.dto';

// Re-export RiderTaskDto so callers can import from warehouse.dto if needed
export type { RiderTaskDto };

// --- Request schemas ---

export const zReceiveReq = z.object({
  orderItemId: z.string().min(1),
  exception: z.enum(['damaged', 'missing', 'mismatch']).optional(),
  notes: z.string().max(255).optional(),
});
export type ReceiveReq = z.infer<typeof zReceiveReq>;

export const zSortReq = z.object({
  orderItemId: z.string().min(1),
  batchId: z.string().optional(),
});
export type SortReq = z.infer<typeof zSortReq>;

export const zCreateBatchReq = z.object({
  warehouseId: z.string().min(1),
  zoneId: z.string().min(1),
  direction: z.string().max(80).optional(),
});
export type CreateBatchReq = z.infer<typeof zCreateBatchReq>;

export const zReassignReq = z.object({
  riderId: z.string().min(1),
});
export type ReassignReq = z.infer<typeof zReassignReq>;

// --- Response DTOs ---

export interface InboundItemDto {
  orderItemId: string;
  orderId: string;
  productName: string;
  qty: number;
  sellerId: string;
  itemStatus: string;
  taskId: string | null;
  taskStatus: string | null;
  arrivedAt: string | null;
}

export interface DispatchBatchDto {
  id: string;
  warehouseId: string;
  zoneId: string | null;
  direction: string | null;
  riderId: string | null;
  status: string;
  createdAt: string;
  dispatchedAt: string | null;
  taskCount?: number;
}

export interface WarehouseDashboardDto {
  inboundCount: number;
  sortedCount: number;
  dispatchedToday: number;
  openBatches: number;
  pendingReturns: number;
}

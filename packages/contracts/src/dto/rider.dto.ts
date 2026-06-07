import { z } from 'zod';

// Task status enum (all valid delivery_task.status values)
export const TASK_STATUS = [
  'assigned',
  'accepted',
  'collected',
  'at_warehouse',
  'out_for_delivery',
  'delivered',
  'failed',
] as const;

export type TaskStatus = (typeof TASK_STATUS)[number];

// --- Request schemas ---

export const zAvailabilityReq = z.object({
  online: z.boolean(),
});
export type AvailabilityReq = z.infer<typeof zAvailabilityReq>;

export const zTaskStatusReq = z.object({
  event: z.enum(['collected', 'at_warehouse', 'out_for_delivery']),
});
export type TaskStatusReq = z.infer<typeof zTaskStatusReq>;

export const zPodReq = z.object({
  method: z.enum(['otp', 'photo', 'signature']),
  value: z.string().min(1),
  recipient: z.string().min(1),
  notes: z.string().max(255).optional(),
  codAmountCollected: z.number().nonnegative().optional(),
});
export type PodReq = z.infer<typeof zPodReq>;

export const zTaskFailReq = z.object({
  reason: z.string().min(3).max(120),
});
export type TaskFailReq = z.infer<typeof zTaskFailReq>;

// --- Response DTOs ---

export interface RiderTaskDto {
  id: string;
  type: 'pickup' | 'delivery';
  orderItemId: string | null;
  batchId: string | null;
  riderId: string | null;
  status: string;
  sequenceNo: number | null;
  proof: Record<string, unknown> | null;
  failReason: string | null;
  attempts: number;
  assignedAt: string | null;
  createdAt: string;
}

export interface CodSummaryDelivery {
  taskId: string;
  orderItemId: string | null;
  amountExpected: number;
  amountCollected: number | null;
}

export interface CodSummaryDto {
  shiftDate: string;
  amountExpected: number;
  deliveries: CodSummaryDelivery[];
}

export interface RiderEarningsDto {
  riderId: string;
  period: string | null;
  total: number;
  rows: Array<{
    id: string;
    taskId: string;
    amount: number;
    status: string;
    period: string;
    createdAt: string;
  }>;
}

import { z } from 'zod';

// --- Request schemas ---

export const zCreateRemittanceReq = z.object({
  riderId: z.string().min(1),
  shiftDate: z.string(),
});
export type CreateRemittanceReq = z.infer<typeof zCreateRemittanceReq>;

export const zReconcileReq = z.object({
  amountReceived: z.number().nonnegative(),
  notes: z.string().max(255).optional(),
});
export type ReconcileReq = z.infer<typeof zReconcileReq>;

// --- Response DTOs ---

export interface CodRemittanceDto {
  id: string;
  riderId: string;
  warehouseId: string;
  shiftDate: string;
  amountExpected: number;
  amountReceived: number | null;
  variance: number | null;
  status: string;
  reconciledBy: string | null;
  reconciledAt: string | null;
  notes: string | null;
  createdAt: string;
}

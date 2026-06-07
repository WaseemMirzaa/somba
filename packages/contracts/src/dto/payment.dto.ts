import { z } from 'zod';

export const zPaymentReq = z.object({
  orderId: z.string().min(1),
  provider: z.enum(['stripe', 'airtel', 'cod']),
  idempotencyKey: z.string().min(8).max(120).optional(),
});

export type PaymentReq = z.infer<typeof zPaymentReq>;

export interface PaymentDto {
  id: string;
  orderId: string;
  provider: string;
  amount: number;
  currency: string;
  status: string;
  order?: { id: string; status: string };
}

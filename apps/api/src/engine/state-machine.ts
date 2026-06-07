import type { OrderStatus } from '@somba/contracts';

const ORDINAL: Record<string, number> = {
  PENDING_PAYMENT: 0,
  PAID: 1,
  AUTO_PROCESSING: 2,
  AWAITING_SELLER_CONFIRMATION: 3,
  READY_FOR_PICKUP: 4,
  RIDER_ASSIGNED: 5,
  PICKED_UP: 6,
  AT_WAREHOUSE: 7,
  SORTED: 8,
  OUT_FOR_DELIVERY: 9,
  DELIVERED: 10,
};

export function deriveHeadline(itemStatuses: string[]): OrderStatus {
  if (itemStatuses.length === 0) return 'PENDING_PAYMENT';
  if (itemStatuses.every((s) => s === 'DELIVERED')) return 'DELIVERED';
  if (itemStatuses.every((s) => s === 'CANCELLED' || s === 'REFUNDED')) return 'CANCELLED';
  if (itemStatuses.some((s) => s === 'OUT_FOR_DELIVERY')) return 'OUT_FOR_DELIVERY';
  const active = itemStatuses.filter((s) => s !== 'CANCELLED' && s !== 'REFUNDED');
  if (active.length === 0) return 'CANCELLED';
  const min = active.reduce((a, b) => (ORDINAL[a] ?? 99) <= (ORDINAL[b] ?? 99) ? a : b);
  return min as OrderStatus;
}

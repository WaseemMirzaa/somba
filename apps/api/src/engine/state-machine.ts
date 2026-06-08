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

/**
 * Guarded transition table: TRANSITIONS[fromStatus][event] = toStatus.
 * This is the single source of truth for all legal item-status mutations.
 */
export const TRANSITIONS: Record<string, Record<string, OrderStatus>> = {
  PENDING_PAYMENT: {
    PAYMENT_CAPTURED: 'PAID',
    PAYMENT_FAILED: 'CANCELLED',
    TTL_EXPIRE: 'CANCELLED',
    COD_PLACED: 'AUTO_PROCESSING',
    BUYER_CANCEL: 'CANCELLED',
  },
  PAID: {
    COMMIT_INVENTORY: 'AUTO_PROCESSING',
    OOS_AT_COMMIT: 'CANCELLED',
    BUYER_CANCEL: 'CANCELLED',
  },
  AUTO_PROCESSING: {
    NOTIFY_SELLER: 'AWAITING_SELLER_CONFIRMATION',
    BUYER_CANCEL: 'CANCELLED',
  },
  AWAITING_SELLER_CONFIRMATION: {
    SELLER_READY: 'READY_FOR_PICKUP',
    SELLER_FLAG_UNAVAILABLE: 'CANCELLED',
    SLA_NO_RESPONSE: 'ON_HOLD',
    BUYER_CANCEL: 'CANCELLED',
  },
  READY_FOR_PICKUP: {
    RIDER_ASSIGNED: 'RIDER_ASSIGNED',
  },
  RIDER_ASSIGNED: {
    RIDER_COLLECTED: 'PICKED_UP',
  },
  PICKED_UP: {
    ARRIVE_WAREHOUSE: 'AT_WAREHOUSE',
  },
  AT_WAREHOUSE: {
    SORT: 'SORTED',
    WAREHOUSE_EXCEPTION: 'ON_HOLD',
  },
  SORTED: {
    DISPATCH: 'OUT_FOR_DELIVERY',
  },
  OUT_FOR_DELIVERY: {
    POD_CAPTURED: 'DELIVERED',
    DELIVERY_FAIL: 'FAILED_DELIVERY',
  },
  FAILED_DELIVERY: {
    RESCHEDULE: 'SORTED',
    MAX_ATTEMPTS: 'ON_HOLD',
  },
  DELIVERED: {
    RETURN_REQUEST: 'RETURN_REQUESTED',
  },
  RETURN_REQUESTED: {
    RETURN_INTAKE: 'RETURNED',
    RETURN_REJECT: 'DELIVERED',
  },
  RETURNED: {
    REFUND: 'REFUNDED',
  },
  ON_HOLD: {
    RESCHEDULE: 'SORTED',
  },
};

export function deriveHeadline(itemStatuses: string[]): { status: OrderStatus; partial: boolean } {
  if (itemStatuses.length === 0) return { status: 'PENDING_PAYMENT', partial: false };

  // --- REFUNDED-aware branch (must precede the DELIVERED short-circuit and the
  // CANCELLED-collapse). A refunded order is semantically distinct from a
  // pre-fulfilment cancellation. ---
  const hasRefunded = itemStatuses.some((s) => s === 'REFUNDED');
  if (hasRefunded) {
    // Items that are neither REFUNDED nor CANCELLED are "still-live" lines.
    const nonRefundedNonCancelled = itemStatuses.filter(
      (s) => s !== 'REFUNDED' && s !== 'CANCELLED',
    );
    if (nonRefundedNonCancelled.length === 0) {
      // Every non-cancelled item is refunded → fully refunded.
      return { status: 'REFUNDED', partial: false };
    }
    // Some refunded, some still-live → partially refunded.
    return { status: 'PARTIALLY_REFUNDED', partial: true };
  }

  if (itemStatuses.every((s) => s === 'DELIVERED')) return { status: 'DELIVERED', partial: false };
  if (itemStatuses.every((s) => s === 'CANCELLED')) return { status: 'CANCELLED', partial: false };
  if (itemStatuses.some((s) => s === 'OUT_FOR_DELIVERY')) {
    const activeStatuses = new Set(itemStatuses.filter((s) => s !== 'CANCELLED'));
    const partial = activeStatuses.size > 1;
    return { status: 'OUT_FOR_DELIVERY', partial };
  }
  const active = itemStatuses.filter((s) => s !== 'CANCELLED');
  if (active.length === 0) return { status: 'CANCELLED', partial: false };

  const activeStatuses = new Set(active);
  const min = active.reduce((a, b) => (ORDINAL[a] ?? 99) <= (ORDINAL[b] ?? 99) ? a : b);
  const status = min as OrderStatus;

  const partial = activeStatuses.size > 1 &&
    (status === 'OUT_FOR_DELIVERY' || status === 'DELIVERED');

  return { status, partial };
}

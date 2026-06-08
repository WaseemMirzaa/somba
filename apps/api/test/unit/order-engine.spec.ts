/**
 * Unit tests for OrderEngineService.transition() and deriveHeadline().
 * Plan §8 U8: every legal transition succeeds, every illegal (from,event)
 * throws STATE.ILLEGAL_TRANSITION, deriveHeadline partial flag is correct,
 * and override bypasses the guard table.
 */
import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { OrderEngineService } from '../../src/engine/order-engine.service';
import { TRANSITIONS, deriveHeadline } from '../../src/engine/state-machine';
import { REPO } from '../../src/config/constants';
import type { IOrderItemRepository, OrderItem } from '../../src/datasource/interfaces/order-item.repository.interface';
import type { IOrderRepository } from '../../src/datasource/interfaces/order.repository.interface';

// Minimal stub factories
function makeItemRepo(): jest.Mocked<IOrderItemRepository> {
  return {
    findById: jest.fn(),
    findMany: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
    findByOrderId: jest.fn(),
  } as unknown as jest.Mocked<IOrderItemRepository>;
}

function makeOrderRepo(): jest.Mocked<IOrderRepository> {
  return {
    findById: jest.fn(),
    findMany: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
  } as unknown as jest.Mocked<IOrderRepository>;
}

function makeItem(itemStatus: string, overrides: Partial<OrderItem> = {}): OrderItem {
  return {
    id: 'item_test',
    orderId: 'ord_test',
    sellerId: 'usr_seller1',
    productId: 'prod_001',
    variantId: 'var_001',
    productTitle: 'Test Product',
    variantLabel: 'S',
    qty: 1,
    unitPrice: 49.99,
    currency: 'USD',
    itemStatus,
    cancelReason: null,
    createdAt: new Date().toISOString(),
    ...overrides,
  } as OrderItem;
}

describe('OrderEngineService unit', () => {
  let service: OrderEngineService;
  let orderItemRepo: jest.Mocked<IOrderItemRepository>;
  let orderRepo: jest.Mocked<IOrderRepository>;

  beforeEach(async () => {
    orderItemRepo = makeItemRepo();
    orderRepo = makeOrderRepo();

    const moduleRef = await Test.createTestingModule({
      providers: [
        OrderEngineService,
        { provide: REPO.ORDER_ITEM, useValue: orderItemRepo },
        { provide: REPO.ORDER, useValue: orderRepo },
      ],
    }).compile();

    service = moduleRef.get(OrderEngineService);
  });

  // -------------------------------------------------------------------------
  // transition() — legal edges
  // -------------------------------------------------------------------------
  describe('transition() — legal transitions', () => {
    const LEGAL_CASES: Array<[string, string, string]> = [
      ['PENDING_PAYMENT', 'PAYMENT_CAPTURED', 'PAID'],
      ['PENDING_PAYMENT', 'PAYMENT_FAILED', 'CANCELLED'],
      ['PENDING_PAYMENT', 'TTL_EXPIRE', 'CANCELLED'],
      ['PENDING_PAYMENT', 'COD_PLACED', 'AUTO_PROCESSING'],
      ['PAID', 'COMMIT_INVENTORY', 'AUTO_PROCESSING'],
      ['PAID', 'OOS_AT_COMMIT', 'CANCELLED'],
      ['AUTO_PROCESSING', 'NOTIFY_SELLER', 'AWAITING_SELLER_CONFIRMATION'],
      ['AWAITING_SELLER_CONFIRMATION', 'SELLER_READY', 'READY_FOR_PICKUP'],
      ['AWAITING_SELLER_CONFIRMATION', 'SELLER_FLAG_UNAVAILABLE', 'CANCELLED'],
      ['AWAITING_SELLER_CONFIRMATION', 'SLA_NO_RESPONSE', 'ON_HOLD'],
      ['READY_FOR_PICKUP', 'RIDER_ASSIGNED', 'RIDER_ASSIGNED'],
      ['RIDER_ASSIGNED', 'RIDER_COLLECTED', 'PICKED_UP'],
      ['PICKED_UP', 'ARRIVE_WAREHOUSE', 'AT_WAREHOUSE'],
      ['AT_WAREHOUSE', 'SORT', 'SORTED'],
      ['AT_WAREHOUSE', 'WAREHOUSE_EXCEPTION', 'ON_HOLD'],
      ['SORTED', 'DISPATCH', 'OUT_FOR_DELIVERY'],
      ['OUT_FOR_DELIVERY', 'POD_CAPTURED', 'DELIVERED'],
      ['OUT_FOR_DELIVERY', 'DELIVERY_FAIL', 'FAILED_DELIVERY'],
      ['FAILED_DELIVERY', 'RESCHEDULE', 'SORTED'],
      ['FAILED_DELIVERY', 'MAX_ATTEMPTS', 'ON_HOLD'],
      ['DELIVERED', 'RETURN_REQUEST', 'RETURN_REQUESTED'],
      ['RETURN_REQUESTED', 'RETURN_INTAKE', 'RETURNED'],
      ['RETURN_REQUESTED', 'RETURN_REJECT', 'DELIVERED'],
      ['RETURNED', 'REFUND', 'REFUNDED'],
      ['ON_HOLD', 'RESCHEDULE', 'SORTED'],
    ];

    it.each(LEGAL_CASES)(
      'transition(%s, %s) → %s',
      async (fromStatus, event, expectedTo) => {
        const item = makeItem(fromStatus);
        const updatedItem = makeItem(expectedTo);

        orderItemRepo.findById.mockResolvedValue(item);
        orderItemRepo.update.mockResolvedValue(updatedItem);
        orderItemRepo.findByOrderId.mockResolvedValue([updatedItem]);
        orderRepo.update.mockResolvedValue(undefined as never);

        const result = await service.transition('item_test', event, { actorId: 'actor_1' });
        expect(result.itemStatus).toBe(expectedTo);

        // Verify update was called with the new status
        expect(orderItemRepo.update).toHaveBeenCalledWith(
          'item_test',
          expect.objectContaining({ itemStatus: expectedTo }),
        );
      },
    );

    it('transition() writes cancelReason when provided in extra', async () => {
      const item = makeItem('PENDING_PAYMENT');
      const updatedItem = makeItem('CANCELLED', { cancelReason: 'test reason' });

      orderItemRepo.findById.mockResolvedValue(item);
      orderItemRepo.update.mockResolvedValue(updatedItem);
      orderItemRepo.findByOrderId.mockResolvedValue([updatedItem]);
      orderRepo.update.mockResolvedValue(undefined as never);

      await service.transition('item_test', 'PAYMENT_FAILED', { actorId: null }, { cancelReason: 'test reason' });

      expect(orderItemRepo.update).toHaveBeenCalledWith(
        'item_test',
        expect.objectContaining({ cancelReason: 'test reason' }),
      );
    });

    it('transition() calls recomputeHeadline (orderRepo.update) after status write', async () => {
      const item = makeItem('PENDING_PAYMENT');
      const updatedItem = makeItem('PAID');

      orderItemRepo.findById.mockResolvedValue(item);
      orderItemRepo.update.mockResolvedValue(updatedItem);
      orderItemRepo.findByOrderId.mockResolvedValue([updatedItem]);
      orderRepo.update.mockResolvedValue(undefined as never);

      await service.transition('item_test', 'PAYMENT_CAPTURED', { actorId: 'usr_buyer1' });

      expect(orderRepo.update).toHaveBeenCalledWith('ord_test', expect.objectContaining({ status: 'PAID' }));
    });
  });

  // -------------------------------------------------------------------------
  // transition() — illegal transitions throw STATE.ILLEGAL_TRANSITION
  // -------------------------------------------------------------------------
  describe('transition() — illegal transitions', () => {
    // A sampling of illegal (fromStatus, event) pairs — one per state that
    // should definitely NOT exist in the table.
    const ILLEGAL_CASES: Array<[string, string]> = [
      ['PENDING_PAYMENT', 'SELLER_READY'],
      ['PENDING_PAYMENT', 'POD_CAPTURED'],
      ['PAID', 'SELLER_READY'],
      ['PAID', 'DELIVER'],
      ['AUTO_PROCESSING', 'PAYMENT_CAPTURED'],
      ['AWAITING_SELLER_CONFIRMATION', 'COMMIT_INVENTORY'],
      ['READY_FOR_PICKUP', 'POD_CAPTURED'],
      ['RIDER_ASSIGNED', 'SELLER_READY'],
      ['PICKED_UP', 'DISPATCH'],
      ['AT_WAREHOUSE', 'POD_CAPTURED'],
      ['SORTED', 'ARRIVE_WAREHOUSE'],
      ['OUT_FOR_DELIVERY', 'SELLER_READY'],
      ['DELIVERED', 'DISPATCH'],
      ['RETURN_REQUESTED', 'SELLER_READY'],
      ['RETURNED', 'POD_CAPTURED'],
      ['CANCELLED', 'SELLER_READY'],
      ['REFUNDED', 'POD_CAPTURED'],
      ['ON_HOLD', 'POD_CAPTURED'],
    ];

    it.each(ILLEGAL_CASES)(
      'transition(%s, %s) throws STATE.ILLEGAL_TRANSITION',
      async (fromStatus, event) => {
        const item = makeItem(fromStatus);
        orderItemRepo.findById.mockResolvedValue(item);

        await expect(
          service.transition('item_test', event, { actorId: null }),
        ).rejects.toMatchObject({ code: 'STATE.ILLEGAL_TRANSITION' });
      },
    );

    it('transition() with unknown event on any state throws STATE.ILLEGAL_TRANSITION', async () => {
      const item = makeItem('OUT_FOR_DELIVERY');
      orderItemRepo.findById.mockResolvedValue(item);

      await expect(
        service.transition('item_test', 'COMPLETELY_UNKNOWN_EVENT', { actorId: null }),
      ).rejects.toMatchObject({ code: 'STATE.ILLEGAL_TRANSITION' });
    });

    it('transition() with unknown fromStatus throws STATE.ILLEGAL_TRANSITION', async () => {
      // Status that doesn't exist in TRANSITIONS
      const item = makeItem('NONEXISTENT_STATUS');
      orderItemRepo.findById.mockResolvedValue(item);

      await expect(
        service.transition('item_test', 'SELLER_READY', { actorId: null }),
      ).rejects.toMatchObject({ code: 'STATE.ILLEGAL_TRANSITION' });
    });
  });

  // -------------------------------------------------------------------------
  // transition() — item not found
  // -------------------------------------------------------------------------
  describe('transition() — item not found', () => {
    it('throws ORDER.NOT_FOUND when item does not exist', async () => {
      orderItemRepo.findById.mockResolvedValue(null);

      await expect(
        service.transition('nonexistent', 'SELLER_READY', { actorId: null }),
      ).rejects.toMatchObject({ code: 'ORDER.NOT_FOUND' });
    });
  });

  // -------------------------------------------------------------------------
  // override() — bypasses the guard table
  // -------------------------------------------------------------------------
  describe('override() — bypasses guard table', () => {
    it('override() sets an arbitrary target status without table lookup', async () => {
      // Transition from CANCELLED → DELIVERED is not in TRANSITIONS table
      // but override() bypasses the guard.
      const item = makeItem('CANCELLED');
      const updatedItem = makeItem('DELIVERED');

      orderItemRepo.findById.mockResolvedValue(item);
      orderItemRepo.update.mockResolvedValue(updatedItem);
      orderItemRepo.findByOrderId.mockResolvedValue([updatedItem]);
      orderRepo.update.mockResolvedValue(undefined as never);

      const result = await service.override('item_test', 'DELIVERED', { actorId: 'usr_superadmin' }, 'admin correction');
      expect(result.itemStatus).toBe('DELIVERED');

      expect(orderItemRepo.update).toHaveBeenCalledWith(
        'item_test',
        expect.objectContaining({ itemStatus: 'DELIVERED' }),
      );
    });

    it('override() still recomputes headline', async () => {
      const item = makeItem('ON_HOLD');
      const updatedItem = makeItem('SORTED');

      orderItemRepo.findById.mockResolvedValue(item);
      orderItemRepo.update.mockResolvedValue(updatedItem);
      orderItemRepo.findByOrderId.mockResolvedValue([updatedItem]);
      orderRepo.update.mockResolvedValue(undefined as never);

      await service.override('item_test', 'SORTED', { actorId: 'usr_superadmin' }, 'manual re-release');

      expect(orderRepo.update).toHaveBeenCalledWith('ord_test', expect.objectContaining({ status: 'SORTED' }));
    });

    it('override() throws ORDER.NOT_FOUND for nonexistent item', async () => {
      orderItemRepo.findById.mockResolvedValue(null);

      await expect(
        service.override('nonexistent', 'DELIVERED', { actorId: 'usr_superadmin' }, 'correction'),
      ).rejects.toMatchObject({ code: 'ORDER.NOT_FOUND' });
    });
  });

  // -------------------------------------------------------------------------
  // TRANSITIONS table — structural completeness
  // -------------------------------------------------------------------------
  describe('TRANSITIONS table completeness', () => {
    it('has exactly 15 from-states', () => {
      expect(Object.keys(TRANSITIONS)).toHaveLength(15);
    });

    it('every from-state entry is a non-empty object', () => {
      for (const [from, events] of Object.entries(TRANSITIONS)) {
        expect(Object.keys(events).length).toBeGreaterThan(0);
      }
    });

    it('all toStatus values in TRANSITIONS are valid OrderStatus strings', () => {
      const knownStatuses = new Set([
        'PENDING_PAYMENT', 'PAID', 'AUTO_PROCESSING', 'AWAITING_SELLER_CONFIRMATION',
        'READY_FOR_PICKUP', 'RIDER_ASSIGNED', 'PICKED_UP', 'AT_WAREHOUSE', 'SORTED',
        'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED_DELIVERY', 'RETURN_REQUESTED',
        'RETURNED', 'REFUNDED', 'CANCELLED', 'ON_HOLD', 'PARTIALLY_REFUNDED',
      ]);
      for (const events of Object.values(TRANSITIONS)) {
        for (const toStatus of Object.values(events)) {
          expect(knownStatuses.has(toStatus)).toBe(true);
        }
      }
    });
  });

  // -------------------------------------------------------------------------
  // deriveHeadline() — partial flag
  // -------------------------------------------------------------------------
  describe('deriveHeadline() — partial flag', () => {
    it('returns partial=false when all items share the same status', () => {
      const result = deriveHeadline(['DELIVERED', 'DELIVERED', 'DELIVERED']);
      expect(result.status).toBe('DELIVERED');
      expect(result.partial).toBe(false);
    });

    it('returns partial=false for single-item order at DELIVERED', () => {
      const result = deriveHeadline(['DELIVERED']);
      expect(result.status).toBe('DELIVERED');
      expect(result.partial).toBe(false);
    });

    it('returns partial=true for OUT_FOR_DELIVERY with mixed active statuses', () => {
      // One item OUT_FOR_DELIVERY, another still SORTED
      const result = deriveHeadline(['OUT_FOR_DELIVERY', 'SORTED']);
      expect(result.status).toBe('OUT_FOR_DELIVERY');
      expect(result.partial).toBe(true);
    });

    it('returns partial=false for uniform OUT_FOR_DELIVERY (all active same)', () => {
      const result = deriveHeadline(['OUT_FOR_DELIVERY', 'OUT_FOR_DELIVERY']);
      expect(result.status).toBe('OUT_FOR_DELIVERY');
      expect(result.partial).toBe(false);
    });

    it('ignores CANCELLED items when computing OUT_FOR_DELIVERY partial', () => {
      // One item out_for_delivery, one cancelled — active set size is 1 → partial=false
      const result = deriveHeadline(['OUT_FOR_DELIVERY', 'CANCELLED']);
      expect(result.status).toBe('OUT_FOR_DELIVERY');
      expect(result.partial).toBe(false);
    });

    it('returns REFUNDED when items are CANCELLED + REFUNDED', () => {
      const result = deriveHeadline(['CANCELLED', 'REFUNDED', 'CANCELLED']);
      expect(result.status).toBe('REFUNDED');
      expect(result.partial).toBe(false);
    });

    it('returns PENDING_PAYMENT for empty item list', () => {
      const result = deriveHeadline([]);
      expect(result.status).toBe('PENDING_PAYMENT');
      expect(result.partial).toBe(false);
    });

    it('headline is the minimum-ordinal status across active items', () => {
      // AWAITING_SELLER_CONFIRMATION (ord=3) and RIDER_ASSIGNED (ord=5) → min is AWAITING_SELLER_CONFIRMATION
      const result = deriveHeadline(['AWAITING_SELLER_CONFIRMATION', 'RIDER_ASSIGNED']);
      expect(result.status).toBe('AWAITING_SELLER_CONFIRMATION');
    });

    it('partial=true for PARTIALLY_REFUNDED with mixed statuses', () => {
      // If computed status is PARTIALLY_REFUNDED (not in ORDINAL, defaults to 99)
      // The partial rule is: activeStatuses.size > 1 && status in {OUT_FOR_DELIVERY, DELIVERED, PARTIALLY_REFUNDED}
      // PARTIALLY_REFUNDED is not reachable via deriveHeadline directly from statuses alone in current logic,
      // but the partial flag checks for it. We test OUT_FOR_DELIVERY + DELIVERED mix → OUT_FOR_DELIVERY (partial).
      const result = deriveHeadline(['DELIVERED', 'OUT_FOR_DELIVERY']);
      expect(result.status).toBe('OUT_FOR_DELIVERY');
      expect(result.partial).toBe(true);
    });

    it('returns REFUNDED (not CANCELLED) when the only non-cancelled item is REFUNDED', () => {
      const result = deriveHeadline(['REFUNDED']);
      expect(result.status).toBe('REFUNDED');
      expect(result.partial).toBe(false);
    });

    it('returns REFUNDED when every non-cancelled item is REFUNDED (mix with CANCELLED)', () => {
      const result = deriveHeadline(['REFUNDED', 'CANCELLED']);
      expect(result.status).toBe('REFUNDED');
      expect(result.partial).toBe(false);
    });

    it('returns PARTIALLY_REFUNDED for [DELIVERED, REFUNDED]', () => {
      const result = deriveHeadline(['DELIVERED', 'REFUNDED']);
      expect(result.status).toBe('PARTIALLY_REFUNDED');
      expect(result.partial).toBe(true);
    });

    it('returns PARTIALLY_REFUNDED when one of several live items is refunded', () => {
      const result = deriveHeadline(['REFUNDED', 'OUT_FOR_DELIVERY', 'SORTED']);
      expect(result.status).toBe('PARTIALLY_REFUNDED');
      expect(result.partial).toBe(true);
    });

    it('still returns CANCELLED when all items are CANCELLED (no REFUNDED)', () => {
      const result = deriveHeadline(['CANCELLED', 'CANCELLED']);
      expect(result.status).toBe('CANCELLED');
      expect(result.partial).toBe(false);
    });
  });
});

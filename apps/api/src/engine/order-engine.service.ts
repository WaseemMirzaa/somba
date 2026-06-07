import { Injectable, Inject } from '@nestjs/common';
import { TRANSITIONS, deriveHeadline } from './state-machine';
import { REPO } from '../config/constants';
import type { OrderStatus } from '@somba/contracts';
import type { IOrderItemRepository, OrderItem } from '../datasource/interfaces/order-item.repository.interface';
import type { IOrderRepository } from '../datasource/interfaces/order.repository.interface';
import { AppError } from '../utils/errors';

@Injectable()
export class OrderEngineService {
  constructor(
    @Inject(REPO.ORDER_ITEM) private readonly orderItemRepo: IOrderItemRepository,
    @Inject(REPO.ORDER) private readonly orderRepo: IOrderRepository,
  ) {}

  /**
   * Guarded item-status transition. Validates (from, event) against TRANSITIONS
   * table, applies the new status, recomputes the order headline.
   */
  async transition(
    itemId: string,
    event: string,
    ctx: { actorId: string | null },
    extra?: { cancelReason?: string },
  ): Promise<OrderItem> {
    const item = await this.orderItemRepo.findById(itemId);
    if (!item) throw new AppError('ORDER.NOT_FOUND', 404);

    const to = TRANSITIONS[item.itemStatus]?.[event];
    if (!to) throw new AppError('STATE.ILLEGAL_TRANSITION', 409);

    const patch: Partial<OrderItem> = { itemStatus: to };
    if (extra?.cancelReason) patch.cancelReason = extra.cancelReason;

    const updated = await this.orderItemRepo.update(itemId, patch);
    await this.recomputeHeadline(item.orderId);
    return updated;
  }

  /**
   * Admin-only bypass: sets item status directly without guard table lookup.
   * Audit is applied by @Audit() on the calling controller action.
   */
  async override(
    itemId: string,
    toStatus: OrderStatus,
    ctx: { actorId: string | null },
    reason: string,
  ): Promise<OrderItem> {
    const item = await this.orderItemRepo.findById(itemId);
    if (!item) throw new AppError('ORDER.NOT_FOUND', 404);

    const updated = await this.orderItemRepo.update(itemId, { itemStatus: toStatus });
    await this.recomputeHeadline(item.orderId);
    return updated;
  }

  /**
   * Recompute and persist the order-level headline status from all item statuses.
   */
  async recomputeHeadline(orderId: string): Promise<void> {
    const items = await this.orderItemRepo.findByOrderId(orderId);
    const head = deriveHeadline(items.map((i) => i.itemStatus));
    await this.orderRepo.update(orderId, { status: head.status } as never);
  }

  /**
   * Exposed for callers that need the headline derived from a known set of statuses
   * (e.g. toDto in orders.service, without re-fetching items again).
   */
  deriveHeadline(itemStatuses: string[]): { status: OrderStatus; partial: boolean } {
    return deriveHeadline(itemStatuses);
  }
}

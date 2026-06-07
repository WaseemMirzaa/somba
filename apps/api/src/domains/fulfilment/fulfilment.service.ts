import { Injectable, Inject } from '@nestjs/common';
import { REPO } from '../../config/constants';
import type { IOrderItemRepository } from '../../datasource/interfaces/order-item.repository.interface';
import { OrderEngineService } from '../../engine/order-engine.service';
import { NotificationService } from '../notifications/notification.service';

@Injectable()
export class FulfilmentService {
  constructor(
    @Inject(REPO.ORDER_ITEM) private readonly orderItemRepo: IOrderItemRepository,
    private readonly orderEngine: OrderEngineService,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * Fan-out: advance all non-cancelled items on an order to
   * AWAITING_SELLER_CONFIRMATION, then notify each seller.
   *
   * Flow (§2.2):
   *   PAID          → COMMIT_INVENTORY  → AUTO_PROCESSING
   *   AUTO_PROCESSING → NOTIFY_SELLER   → AWAITING_SELLER_CONFIRMATION
   *
   * Called from PaymentsService after stripe/airtel/cod capture.
   */
  async autoProcess(orderId: string): Promise<void> {
    const items = await this.orderItemRepo.findByOrderId(orderId);
    const TERMINAL = new Set(['CANCELLED', 'REFUNDED']);

    for (const item of items) {
      if (TERMINAL.has(item.itemStatus)) continue;

      // PAID → AUTO_PROCESSING (stripe/airtel path)
      // AUTO_PROCESSING is already the state for COD (COD_PLACED sets it) — that
      // transition is a no-op because TRANSITIONS[AUTO_PROCESSING] has no
      // COMMIT_INVENTORY edge, so we skip directly to NOTIFY_SELLER.
      if (item.itemStatus === 'PAID') {
        await this.orderEngine.transition(item.id, 'COMMIT_INVENTORY', { actorId: null });
      }

      // AUTO_PROCESSING → AWAITING_SELLER_CONFIRMATION
      const refreshed = await this.orderItemRepo.findById(item.id);
      if (!refreshed || refreshed.itemStatus !== 'AUTO_PROCESSING') continue;

      await this.orderEngine.transition(item.id, 'NOTIFY_SELLER', { actorId: null });

      // Notify the seller who owns this item
      await this.notificationService.notify(
        item.sellerId,
        'new_order_item',
        { orderItemId: item.id, orderId },
        'in_app',
      );
    }
  }
}

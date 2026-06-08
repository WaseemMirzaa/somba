import { Injectable, Inject } from '@nestjs/common';
import { REPO } from '../../config/constants';
import type { IOrderItemRepository, OrderItem } from '../../datasource/interfaces/order-item.repository.interface';
import type { IVariantRepository } from '../../datasource/interfaces/variant.repository.interface';
import type { IPaymentRepository } from '../../datasource/interfaces/payment.repository.interface';
import type { IRefundRepository } from '../../datasource/interfaces/refund.repository.interface';
import type { IOrderRepository } from '../../datasource/interfaces/order.repository.interface';
import type { IDeliveryTaskRepository } from '../../datasource/interfaces/delivery-task.repository.interface';
import type { IProductRepository } from '../../datasource/interfaces/product.repository.interface';
import type { Locale } from '@somba/contracts';
import { OrderEngineService } from '../../engine/order-engine.service';
import { RiderAssignmentService } from '../fulfilment/rider-assignment.service';
import { NotificationService } from '../notifications/notification.service';
import { AppError } from '../../utils/errors';

interface SellerOrderItemDto {
  id: string;
  orderId: string;
  productTitle: string;
  variantTitle: string;
  qty: number;
  unitPrice: number;
  status: string;
  createdAt: string;
}

interface SellerOrdersDto {
  rows: SellerOrderItemDto[];
  total: number;
}

@Injectable()
export class SellerService {
  constructor(
    @Inject(REPO.ORDER_ITEM) private readonly orderItemRepo: IOrderItemRepository,
    @Inject(REPO.VARIANT) private readonly variantRepo: IVariantRepository,
    @Inject(REPO.PAYMENT) private readonly paymentRepo: IPaymentRepository,
    @Inject(REPO.REFUND) private readonly refundRepo: IRefundRepository,
    @Inject(REPO.ORDER) private readonly orderRepo: IOrderRepository,
    @Inject(REPO.DELIVERY_TASK) private readonly taskRepo: IDeliveryTaskRepository,
    @Inject(REPO.PRODUCT) private readonly productRepo: IProductRepository,
    private readonly orderEngine: OrderEngineService,
    private readonly riderAssignment: RiderAssignmentService,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * Seller marks an order item as ready for pickup (§2.1 step 2).
   * AWAITING_SELLER_CONFIRMATION → READY_FOR_PICKUP.
   */
  async markReady(sellerUserId: string, orderItemId: string): Promise<OrderItem> {
    const item = await this.orderItemRepo.findById(orderItemId);
    if (!item) throw new AppError('ORDER.NOT_FOUND', 404);
    if (item.sellerId !== sellerUserId) throw new AppError('RBAC.FORBIDDEN', 403);

    await this.orderEngine.transition(orderItemId, 'SELLER_READY', { actorId: sellerUserId });

    // Create pickup delivery_task
    const task = await this.taskRepo.create({
      type: 'pickup',
      orderItemId,
      batchId: null,
      riderId: null,
      status: 'assigned',
      sequenceNo: null,
      proof: null,
      failReason: null,
      attempts: 0,
      assignedAt: null,
    } as never);

    // Attempt rider auto-assign (§2.3)
    // Resolve seller city from the order's address snapshot
    const order = await this.orderRepo.findById(item.orderId);
    const sellerCity: string = (order?.addressSnapshot as Record<string, string> | null)?.['city'] ?? 'Kinshasa';

    await this.riderAssignment.autoAssign(task, sellerCity, orderItemId);

    // Notify buyer
    await this.notificationService.notify(
      await this.getBuyerId(item.orderId),
      'item_ready',
      { orderItemId, orderId: item.orderId },
      'in_app',
    );

    // Return the refreshed item
    return (await this.orderItemRepo.findById(orderItemId))!;
  }

  /**
   * Seller flags an order item as unavailable (§2.1 step 3).
   * AWAITING_SELLER_CONFIRMATION → CANCELLED.
   * Restores stockQty (reservedQty already zeroed at payment-time per P2 fix).
   */
  async flagUnavailable(
    sellerUserId: string,
    orderItemId: string,
    reason: string,
  ): Promise<OrderItem> {
    const item = await this.orderItemRepo.findById(orderItemId);
    if (!item) throw new AppError('ORDER.NOT_FOUND', 404);
    if (item.sellerId !== sellerUserId) throw new AppError('RBAC.FORBIDDEN', 403);

    await this.orderEngine.transition(
      orderItemId,
      'SELLER_FLAG_UNAVAILABLE',
      { actorId: sellerUserId },
      { cancelReason: reason },
    );

    // Restore stockQty only (reservedQty was zeroed at payment capture — P2 fix)
    const variant = await this.variantRepo.findById(item.variantId);
    if (variant) {
      await this.variantRepo.update(variant.id, {
        stockQty: variant.stockQty + item.qty,
      } as never);
    }

    // Create a refund row (method derived from payment provider)
    const payment = await this.paymentRepo.findByOrderId(item.orderId);
    let refundMethod = 'manual';
    if (payment) {
      if (payment.provider === 'stripe') refundMethod = 'stripe';
      else if (payment.provider === 'airtel') refundMethod = 'airtel';
      else if (payment.provider === 'cod') refundMethod = 'manual';
    }

    await this.refundRepo.create({
      orderId: item.orderId,
      orderItemId,
      amount: item.qty * item.unitPrice,
      reason,
      method: refundMethod,
      status: 'pending',
      processedAt: null,
    } as never);

    // Notify buyer
    await this.notificationService.notify(
      await this.getBuyerId(item.orderId),
      'item_cancelled',
      { orderItemId, orderId: item.orderId, reason },
      'in_app',
    );

    return (await this.orderItemRepo.findById(orderItemId))!;
  }

  async listOrders(
    sellerId: string,
    page: number,
    limit: number,
    locale: Locale,
  ): Promise<SellerOrdersDto> {
    const offset = (page - 1) * limit;
    const allItems = await this.orderItemRepo.findAll();
    const sellerItems = allItems.filter((i) => i.sellerId === sellerId);
    const total = sellerItems.length;

    const rows = await Promise.all(
      sellerItems
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(offset, offset + limit)
        .map(async (item) => {
          const variant = await this.variantRepo.findById(item.variantId);
          const product = variant
            ? await this.productRepo.findById(variant.productId)
            : null;

          const productTitle =
            locale === 'en'
              ? product?.titleEn ?? product?.titleFr ?? 'Unknown'
              : product?.titleFr ?? product?.titleEn ?? 'Unknown';

          return {
            id: item.id,
            orderId: item.orderId,
            productTitle,
            variantTitle: variant?.name ?? '',
            qty: item.qty,
            unitPrice: item.unitPrice,
            status: item.status,
            createdAt: item.createdAt,
          };
        }),
    );

    return { rows, total };
  }

  private async getBuyerId(orderId: string): Promise<string> {
    const order = await this.orderRepo.findById(orderId);
    return order?.buyerId ?? '';
  }
}

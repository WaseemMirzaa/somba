import { Injectable, Inject } from '@nestjs/common';
import { REPO } from '../../config/constants';
import type { IOrderItemRepository, OrderItem } from '../../datasource/interfaces/order-item.repository.interface';
import type { IVariantRepository } from '../../datasource/interfaces/variant.repository.interface';
import type { IPaymentRepository } from '../../datasource/interfaces/payment.repository.interface';
import type { IRefundRepository } from '../../datasource/interfaces/refund.repository.interface';
import type { IOrderRepository } from '../../datasource/interfaces/order.repository.interface';
import type { IDeliveryTaskRepository } from '../../datasource/interfaces/delivery-task.repository.interface';
import type { IProductRepository, Product } from '../../datasource/interfaces/product.repository.interface';
import type { ISellerProfileRepository, SellerProfile } from '../../datasource/interfaces/seller-profile.repository.interface';
import type { Locale, ProductListItem } from '@somba/contracts';
import { OrderEngineService } from '../../engine/order-engine.service';
import { RiderAssignmentService } from '../fulfilment/rider-assignment.service';
import { NotificationService } from '../notifications/notification.service';
import { AppError } from '../../utils/errors';

export interface SellerOrderItemDto {
  id: string;
  orderId: string;
  productTitle: string;
  variantTitle: string;
  qty: number;
  unitPrice: number;
  status: string;
  createdAt: string;
}

export interface SellerOrdersDto {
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
    @Inject(REPO.SELLER_PROFILE) private readonly sellerProfileRepo: ISellerProfileRepository,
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
    const { rows: sellerItems, total } = await this.orderItemRepo.findMany(
      { sellerId },
      { page, limit, sort: '-createdAt' },
    );

    const rows = await Promise.all(
      sellerItems
        .map(async (item) => {
          const variant = await this.variantRepo.findById(item.variantId);
          const product = variant
            ? await this.productRepo.findById(variant.productId)
            : null;

          const productTitle =
            locale === 'en'
              ? product?.titleEn ?? product?.titleFr ?? 'Unknown'
              : product?.titleFr ?? product?.titleEn ?? 'Unknown';

          const variantTitle = variant?.optionValues
            ? Object.values(variant.optionValues).join(' / ')
            : '';

          return {
            id: item.id,
            orderId: item.orderId,
            productTitle,
            variantTitle,
            qty: item.qty,
            unitPrice: item.unitPrice,
            status: item.itemStatus,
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

  // ── Products ─────────────────────────────────────────────────────────

  async listProducts(
    sellerId: string,
    page: number,
    limit: number,
    locale: Locale,
  ): Promise<{ rows: ProductListItem[]; total: number }> {
    const { rows, total } = await this.productRepo.findMany(
      { sellerId } as Partial<Product>,
      { page, limit, sort: 'createdAt:desc' },
    );
    const items: ProductListItem[] = await Promise.all(
      rows
        .filter((p) => !p.deletedAt)
        .map(async (p) => {
          const variants = await this.variantRepo.findByProductId(p.id);
          return {
            id: p.id,
            title: locale === 'en' ? (p.titleEn ?? p.titleFr ?? '') : (p.titleFr ?? p.titleEn ?? ''),
            basePrice: p.basePrice,
            compareAtPrice: p.compareAtPrice,
            image: p.images?.[0] ?? null,
            sellerId: p.sellerId,
            sellerName: '',
            categoryId: p.categoryId,
            rating: null,
            inStock: variants.some((v) => v.stockQty - v.reservedQty > 0),
          };
        }),
    );
    return { rows: items, total };
  }

  async createProduct(
    sellerId: string,
    body: {
      titleFr?: string;
      titleEn?: string;
      descriptionFr?: string;
      descriptionEn?: string;
      categoryId: string;
      basePrice: number;
      compareAtPrice?: number | null;
      sku?: string | null;
      tags?: string[];
      status?: string;
    },
    locale: Locale,
  ): Promise<ProductListItem> {
    const product = await this.productRepo.create({
      sellerId,
      titleFr: body.titleFr ?? null,
      titleEn: body.titleEn ?? null,
      descriptionFr: body.descriptionFr ?? null,
      descriptionEn: body.descriptionEn ?? null,
      categoryId: body.categoryId,
      basePrice: body.basePrice,
      compareAtPrice: body.compareAtPrice ?? null,
      sku: body.sku ?? null,
      barcode: null,
      weight: null,
      images: null,
      tags: body.tags ?? null,
      status: body.status ?? 'draft',
      deletedAt: null,
    } as Omit<Product, 'id' | 'createdAt'>);
    return {
      id: product.id,
      title: locale === 'en' ? (product.titleEn ?? product.titleFr ?? '') : (product.titleFr ?? product.titleEn ?? ''),
      basePrice: product.basePrice,
      compareAtPrice: product.compareAtPrice,
      image: product.images?.[0] ?? null,
      sellerId: product.sellerId,
      sellerName: '',
      categoryId: product.categoryId,
      rating: null,
      inStock: false,
    };
  }

  async updateProduct(
    sellerId: string,
    productId: string,
    body: {
      titleFr?: string;
      titleEn?: string;
      descriptionFr?: string;
      descriptionEn?: string;
      categoryId: string;
      basePrice: number;
      compareAtPrice?: number | null;
      sku?: string | null;
      tags?: string[];
      status?: string;
    },
    locale: Locale,
  ): Promise<ProductListItem> {
    const product = await this.productRepo.findById(productId);
    if (!product || product.deletedAt) throw new AppError('NOT_FOUND', 404);
    if (product.sellerId !== sellerId) throw new AppError('RBAC.FORBIDDEN', 403);

    const updated = await this.productRepo.update(productId, {
      titleFr: body.titleFr ?? product.titleFr,
      titleEn: body.titleEn ?? product.titleEn,
      descriptionFr: body.descriptionFr ?? product.descriptionFr,
      descriptionEn: body.descriptionEn ?? product.descriptionEn,
      categoryId: body.categoryId,
      basePrice: body.basePrice,
      compareAtPrice: body.compareAtPrice ?? null,
      sku: body.sku ?? product.sku,
      tags: body.tags ?? product.tags,
      status: body.status ?? product.status,
    } as Partial<Product>);
    const variants = await this.variantRepo.findByProductId(updated.id);
    return {
      id: updated.id,
      title: locale === 'en' ? (updated.titleEn ?? updated.titleFr ?? '') : (updated.titleFr ?? updated.titleEn ?? ''),
      basePrice: updated.basePrice,
      compareAtPrice: updated.compareAtPrice,
      image: updated.images?.[0] ?? null,
      sellerId: updated.sellerId,
      sellerName: '',
      categoryId: updated.categoryId,
      rating: null,
      inStock: variants.some((v) => v.stockQty - v.reservedQty > 0),
    };
  }

  async deleteProduct(sellerId: string, productId: string): Promise<{ ok: boolean }> {
    const product = await this.productRepo.findById(productId);
    if (!product || product.deletedAt) throw new AppError('NOT_FOUND', 404);
    if (product.sellerId !== sellerId) throw new AppError('RBAC.FORBIDDEN', 403);
    await this.productRepo.softDelete(productId);
    return { ok: true };
  }

  // ── Storefront ─────────────────────────────────────────────────────────

  async getStorefront(sellerId: string): Promise<SellerProfile> {
    const profile = await this.sellerProfileRepo.findOne({ userId: sellerId } as Partial<SellerProfile>);
    if (!profile) throw new AppError('NOT_FOUND', 404);
    return profile;
  }

  async updateStorefront(
    sellerId: string,
    body: {
      taglineFr?: string | null;
      taglineEn?: string | null;
      descriptionFr?: string | null;
      descriptionEn?: string | null;
      published?: boolean;
    },
  ): Promise<SellerProfile> {
    const profile = await this.sellerProfileRepo.findOne({ userId: sellerId } as Partial<SellerProfile>);
    if (!profile) throw new AppError('NOT_FOUND', 404);
    if (body.published === true && profile.approvalStatus !== 'approved') {
      throw new AppError('SELLER.NOT_APPROVED', 403);
    }
    const patch: Partial<SellerProfile> = {};
    if (body.taglineFr !== undefined) patch.taglineFr = body.taglineFr;
    if (body.taglineEn !== undefined) patch.taglineEn = body.taglineEn;
    if (body.descriptionFr !== undefined) patch.descriptionFr = body.descriptionFr;
    if (body.descriptionEn !== undefined) patch.descriptionEn = body.descriptionEn;
    if (body.published !== undefined) patch.published = body.published;
    return this.sellerProfileRepo.update(profile.id, patch);
  }
}

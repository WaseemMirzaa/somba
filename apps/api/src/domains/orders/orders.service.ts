import { Injectable, Inject } from '@nestjs/common';
import type { Locale, CheckoutReq, OrderDto, OrderCancelReq } from '@somba/contracts';
import { REPO } from '../../config/constants';
import type { IOrderRepository } from '../../datasource/interfaces/order.repository.interface';
import type { IOrderItemRepository } from '../../datasource/interfaces/order-item.repository.interface';
import type { ICartRepository } from '../../datasource/interfaces/cart.repository.interface';
import type { ICartItemRepository } from '../../datasource/interfaces/cart-item.repository.interface';
import type { IVariantRepository } from '../../datasource/interfaces/variant.repository.interface';
import type { IProductRepository, Product } from '../../datasource/interfaces/product.repository.interface';
import type { IAddressRepository } from '../../datasource/interfaces/address.repository.interface';
import type { IPlatformSettingRepository } from '../../datasource/interfaces/platform-setting.repository.interface';
import type { IPromoCodeRepository } from '../../datasource/interfaces/promo-code.repository.interface';
import type { IPromoRedemptionRepository } from '../../datasource/interfaces/promo-redemption.repository.interface';
import type { IZoneRepository } from '../../datasource/interfaces/zone.repository.interface';
import { CartService } from '../cart/cart.service';
import { OrderEngineService } from '../../engine/order-engine.service';
import { AppError } from '../../utils/errors';
import { resolveZoneId } from '../../utils/zone';

const CANCELLABLE = new Set([
  'PENDING_PAYMENT',
  'PAID',
  'AUTO_PROCESSING',
  'AWAITING_SELLER_CONFIRMATION',
]);

function pickTitle(p: Product, locale: Locale): string {
  return locale === 'en' ? p.titleEn ?? p.titleFr ?? '' : p.titleFr ?? p.titleEn ?? '';
}

@Injectable()
export class OrdersService {
  constructor(
    @Inject(REPO.ORDER) private readonly orderRepo: IOrderRepository,
    @Inject(REPO.ORDER_ITEM) private readonly orderItemRepo: IOrderItemRepository,
    @Inject(REPO.CART) private readonly cartRepo: ICartRepository,
    @Inject(REPO.CART_ITEM) private readonly cartItemRepo: ICartItemRepository,
    @Inject(REPO.VARIANT) private readonly variantRepo: IVariantRepository,
    @Inject(REPO.PRODUCT) private readonly productRepo: IProductRepository,
    @Inject(REPO.ADDRESS) private readonly addressRepo: IAddressRepository,
    @Inject(REPO.PLATFORM_SETTING) private readonly settingsRepo: IPlatformSettingRepository,
    @Inject(REPO.PROMO_CODE) private readonly promoRepo: IPromoCodeRepository,
    @Inject(REPO.PROMO_REDEMPTION) private readonly promoRedemptionRepo: IPromoRedemptionRepository,
    @Inject(REPO.ZONE) private readonly zoneRepo: IZoneRepository,
    private readonly cartService: CartService,
    private readonly orderEngine: OrderEngineService,
  ) {}

  private async getDeliveryFee(zoneId: string | null): Promise<number> {
    if (!zoneId) return 0;
    const setting = await this.settingsRepo.getByKey('delivery_fee_by_zone');
    const map = (setting?.value ?? {}) as Record<string, { usd?: number }>;
    return map[zoneId]?.usd ?? 0;
  }

  private async getReservationTtlMinutes(): Promise<number> {
    const setting = await this.settingsRepo.getByKey('reservation_ttl_minutes');
    const minutes = (setting?.value as { minutes?: number } | undefined)?.minutes;
    return minutes ?? 30;
  }

  private async getCodCap(): Promise<number> {
    const setting = await this.settingsRepo.getByKey('cod_max_order_value');
    return (setting?.value as { usd?: number } | undefined)?.usd ?? 150;
  }

  async checkout(buyerId: string, dto: CheckoutReq, locale: Locale): Promise<OrderDto> {
    const cartDto = await this.cartService.getCart(buyerId, locale);
    if (cartDto.items.length === 0) throw new AppError('CHECKOUT.EMPTY_CART', 422);

    const lines = await this.cartService.getCheckoutLines(buyerId);
    if (lines.length === 0) throw new AppError('CHECKOUT.EMPTY_CART', 422);

    const address = await this.addressRepo.findById(dto.addressId);
    if (!address || address.userId !== buyerId || address.deletedAt) {
      throw new AppError('ACCOUNT.ADDRESS_NOT_FOUND', 404);
    }

    // ZONE-repo refactor (U2): replace mockStore.table('zones') shortcut with IZoneRepository
    const zoneRows = await this.zoneRepo.findByCity(address.city);
    const zoneId = address.zoneId ?? resolveZoneId(address.city, address.commune, zoneRows);
    if (!zoneId) throw new AppError('CHECKOUT.ZONE_UNAVAILABLE', 422);
    const deliveryFee = await this.getDeliveryFee(zoneId);
    const total = Math.round((cartDto.subtotal - cartDto.discount + deliveryFee) * 100) / 100;

    if (dto.paymentProvider === 'cod') {
      const cap = await this.getCodCap();
      if (total > cap) throw new AppError('CHECKOUT.COD_CAP_EXCEEDED', 422);
      const codEnabled = await this.settingsRepo.getByKey('cod_enabled');
      if (!(codEnabled?.value as { enabled?: boolean } | undefined)?.enabled) {
        throw new AppError('CHECKOUT.COD_DISABLED', 422);
      }
    }

    for (const line of lines) {
      const available = line.variant.stockQty - line.variant.reservedQty;
      if (available < line.qty) throw new AppError('CHECKOUT.OUT_OF_STOCK', 409);
      if (line.variant.price !== line.priceSnapshot) throw new AppError('CHECKOUT.PRICE_CHANGED', 409);
      await this.variantRepo.update(line.variant.id, {
        reservedQty: line.variant.reservedQty + line.qty,
      } as never);
    }

    const ttlMin = await this.getReservationTtlMinutes();
    const reservationExpiresAt = new Date(Date.now() + ttlMin * 60_000).toISOString();

    const cart = await this.cartRepo.findByBuyerId(buyerId);
    if (!cart) throw new AppError('NOT_FOUND', 404);

    const order = await this.orderRepo.create({
      buyerId,
      status: 'PENDING_PAYMENT',
      subtotal: cartDto.subtotal,
      discount: cartDto.discount,
      deliveryFee,
      total,
      currency: 'USD',
      fxRateSnapshot: null,
      paymentId: null,
      promoId: cart.promoId,
      deliveryZoneId: zoneId,
      addressSnapshot: address as unknown as Record<string, unknown>,
      note: dto.note ?? null,
      reservationExpiresAt,
      deletedAt: null,
    } as never);

    const sellerGroups = new Map<string, string>();
    for (const line of lines) {
      if (!sellerGroups.has(line.product.sellerId)) {
        sellerGroups.set(line.product.sellerId, `fg_${line.product.sellerId}`);
      }
      await this.orderItemRepo.create({
        orderId: order.id,
        sellerId: line.product.sellerId,
        variantId: line.variant.id,
        productTitle: pickTitle(
          { titleFr: line.product.titleFr, titleEn: line.product.titleEn } as Product,
          locale,
        ),
        optionValues: line.variant.optionValues,
        qty: line.qty,
        unitPrice: line.priceSnapshot,
        itemStatus: 'PENDING_PAYMENT',
        fulfilmentGroup: sellerGroups.get(line.product.sellerId)!,
        cancelReason: null,
      } as never);
    }

    if (cart.promoId) {
      const promo = await this.promoRepo.findById(cart.promoId);
      if (promo) {
        await this.promoRepo.update(promo.id, { usedCount: promo.usedCount + 1 } as never);
        const nowIso = new Date().toISOString();
        await this.promoRedemptionRepo.create({
          promoId: promo.id,
          orderId: order.id,
          buyerId,
          redeemedAt: nowIso,
        } as never);
      }
    }

    await this.cartItemRepo.deleteByCartId(cart.id);
    await this.cartRepo.update(cart.id, { promoCode: null, promoId: null } as never);

    return this.toDto(order.id, locale);
  }

  async listOrders(buyerId: string, page = 1, limit = 20, locale: Locale): Promise<{ rows: OrderDto[]; total: number }> {
    const { rows, total } = await this.orderRepo.findByBuyerId(buyerId, { page, limit });
    const dtos = await Promise.all(rows.map((o) => this.toDto(o.id, locale)));
    return { rows: dtos, total };
  }

  async getOrder(buyerId: string, orderId: string, locale: Locale): Promise<OrderDto> {
    const order = await this.orderRepo.findById(orderId);
    if (!order || order.buyerId !== buyerId) throw new AppError('ORDER.NOT_FOUND', 404);
    return this.toDto(orderId, locale);
  }

  async cancel(buyerId: string, orderId: string, dto: OrderCancelReq, locale: Locale): Promise<OrderDto> {
    await this.getOrder(buyerId, orderId, locale);
    const items = await this.orderItemRepo.findByOrderId(orderId);
    const targets = dto.itemIds?.length
      ? items.filter((i) => dto.itemIds!.includes(i.id))
      : items;

    if (targets.length === 0) throw new AppError('ORDER.NOT_FOUND', 404);

    if (!dto.itemIds?.length) {
      const blocked = items.some((i) => !CANCELLABLE.has(i.itemStatus));
      if (blocked) throw new AppError('ORDER.CANCEL_NOT_ALLOWED', 409);
    } else {
      for (const item of targets) {
        if (!CANCELLABLE.has(item.itemStatus)) {
          throw new AppError('ORDER.CANCEL_NOT_ALLOWED', 409);
        }
      }
    }

    for (const item of targets) {
      const wasPending = item.itemStatus === 'PENDING_PAYMENT';
      await this.orderEngine.transition(item.id, 'BUYER_CANCEL', { actorId: buyerId }, {
        cancelReason: dto.reason ?? 'buyer_cancelled',
      });
      const variant = await this.variantRepo.findById(item.variantId);
      if (variant && wasPending) {
        await this.variantRepo.update(variant.id, {
          reservedQty: Math.max(0, variant.reservedQty - item.qty),
        } as never);
      }
    }

    return this.toDto(orderId, locale);
  }

  async reorder(buyerId: string, orderId: string, locale: Locale) {
    await this.getOrder(buyerId, orderId, locale);
    const items = await this.orderItemRepo.findByOrderId(orderId);
    for (const item of items) {
      const variant = await this.variantRepo.findById(item.variantId);
      if (!variant) continue;
      try {
        await this.cartService.addItem(
          buyerId,
          { variantId: item.variantId, qty: Math.min(item.qty, 99) },
          locale,
        );
      } catch {
        // best-effort reorder
      }
    }
    return this.cartService.getCart(buyerId, locale);
  }

  private async toDto(orderId: string, _locale: Locale): Promise<OrderDto> {
    const order = await this.orderRepo.findById(orderId);
    if (!order) throw new AppError('ORDER.NOT_FOUND', 404);
    const items = await this.orderItemRepo.findByOrderId(orderId);
    // deriveHeadline now returns { status, partial }
    const head = this.orderEngine.deriveHeadline(items.map((i) => i.itemStatus));
    if (head.status !== order.status) {
      await this.orderRepo.update(orderId, { status: head.status } as never);
    }
    return {
      id: order.id,
      status: head.status,
      subtotal: order.subtotal,
      discount: order.discount,
      deliveryFee: order.deliveryFee,
      total: order.total,
      currency: order.currency,
      items: items.map((i) => ({
        id: i.id,
        sellerId: i.sellerId,
        variantId: i.variantId,
        productTitle: i.productTitle,
        qty: i.qty,
        unitPrice: i.unitPrice,
        itemStatus: i.itemStatus,
      })),
      addressSnapshot: order.addressSnapshot,
      createdAt: order.createdAt,
      partialDelivery: head.partial,
    };
  }

  /** Release reservations and cancel expired PENDING_PAYMENT orders. */
  async sweepExpiredReservations(): Promise<number> {
    const now = new Date().toISOString();
    const { rows } = await this.orderRepo.findMany(
      { status: 'PENDING_PAYMENT' } as never,
      { limit: 100 },
    );
    let swept = 0;
    for (const order of rows) {
      if (!order.reservationExpiresAt || order.reservationExpiresAt > now) continue;
      const items = await this.orderItemRepo.findByOrderId(order.id);
      for (const item of items) {
        // Keep reservedQty restore verbatim
        const variant = await this.variantRepo.findById(item.variantId);
        if (variant) {
          await this.variantRepo.update(variant.id, {
            reservedQty: Math.max(0, variant.reservedQty - item.qty),
          } as never);
        }
        // Route through guarded transition(); engine recomputes headline (all-cancelled → CANCELLED)
        await this.orderEngine.transition(item.id, 'TTL_EXPIRE', { actorId: null });
      }
      // No manual orderRepo.update({ status: 'CANCELLED' }) — transition() recomputes headline
      swept++;
    }
    return swept;
  }
}

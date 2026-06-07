import { Injectable, Inject } from '@nestjs/common';
import type { Locale, CartDto, CartItemDto, AddCartItemReq, UpdateCartItemReq } from '@somba/contracts';
import { REPO } from '../../config/constants';
import type { ICartRepository } from '../../datasource/interfaces/cart.repository.interface';
import type { ICartItemRepository } from '../../datasource/interfaces/cart-item.repository.interface';
import type { IVariantRepository } from '../../datasource/interfaces/variant.repository.interface';
import type { IProductRepository, Product } from '../../datasource/interfaces/product.repository.interface';
import type { IUserRepository } from '../../datasource/interfaces/user.repository.interface';
import type { IPromoCodeRepository, PromoCode } from '../../datasource/interfaces/promo-code.repository.interface';
import type { IPromoRedemptionRepository } from '../../datasource/interfaces/promo-redemption.repository.interface';
import { AppError } from '../../utils/errors';

function pickTitle(p: Product, locale: Locale): string {
  return locale === 'en' ? p.titleEn ?? p.titleFr ?? '' : p.titleFr ?? p.titleEn ?? '';
}

@Injectable()
export class CartService {
  constructor(
    @Inject(REPO.CART) private readonly cartRepo: ICartRepository,
    @Inject(REPO.CART_ITEM) private readonly cartItemRepo: ICartItemRepository,
    @Inject(REPO.VARIANT) private readonly variantRepo: IVariantRepository,
    @Inject(REPO.PRODUCT) private readonly productRepo: IProductRepository,
    @Inject(REPO.USER) private readonly userRepo: IUserRepository,
    @Inject(REPO.PROMO_CODE) private readonly promoRepo: IPromoCodeRepository,
    @Inject(REPO.PROMO_REDEMPTION) private readonly promoRedemptionRepo: IPromoRedemptionRepository,
  ) {}

  private async getOrCreateCart(buyerId: string) {
    let cart = await this.cartRepo.findByBuyerId(buyerId);
    if (!cart) {
      cart = await this.cartRepo.create({
        buyerId,
        promoCode: null,
        promoId: null,
      } as never);
    }
    return cart;
  }

  private calcDiscount(subtotal: number, promo: PromoCode | null): number {
    if (!promo) return 0;
    if (promo.type === 'percent') return Math.round(subtotal * (promo.value / 100) * 100) / 100;
    if (promo.type === 'fixed') return Math.min(subtotal, promo.value);
    return 0;
  }

  private async buildDto(cart: { id: string; promoCode: string | null; promoId: string | null }, locale: Locale): Promise<CartDto> {
    const rows = await this.cartItemRepo.findByCartId(cart.id);
    const items: CartItemDto[] = [];
    let subtotal = 0;
    for (const row of rows) {
      const variant = await this.variantRepo.findById(row.variantId);
      if (!variant) continue;
      const product = await this.productRepo.findById(variant.productId);
      if (!product || product.deletedAt || product.status !== 'active') continue;
      const seller = await this.userRepo.findById(product.sellerId);
      const unitPrice = row.priceSnapshot;
      const lineTotal = Math.round(unitPrice * row.qty * 100) / 100;
      subtotal += lineTotal;
      items.push({
        id: row.id,
        variantId: row.variantId,
        productId: product.id,
        title: pickTitle(product, locale),
        sellerId: product.sellerId,
        sellerName: seller?.name ?? '',
        optionValues: variant.optionValues,
        qty: row.qty,
        unitPrice,
        lineTotal,
      });
    }
    subtotal = Math.round(subtotal * 100) / 100;
    let promo: PromoCode | null = null;
    if (cart.promoId) promo = await this.promoRepo.findById(cart.promoId);
    const discount = this.calcDiscount(subtotal, promo);
    return {
      id: cart.id,
      items,
      subtotal,
      discount,
      promoCode: cart.promoCode,
      total: Math.round((subtotal - discount) * 100) / 100,
    };
  }

  async getCart(buyerId: string, locale: Locale): Promise<CartDto> {
    const cart = await this.getOrCreateCart(buyerId);
    return this.buildDto(cart, locale);
  }

  /** Resolved, filtered cart lines for checkout — single source of truth for
   *  pricing, reservation, and order-item creation. Excludes lines whose
   *  product is deleted or not active (same filter as buildDto). */
  async getCheckoutLines(
    buyerId: string,
  ): Promise<
    {
      cartItemId: string;
      variant: { id: string; productId: string; price: number; stockQty: number; reservedQty: number; optionValues: Record<string, string> | null };
      product: { id: string; sellerId: string; titleFr: string | null; titleEn: string | null };
      qty: number;
      priceSnapshot: number;
    }[]
  > {
    const cart = await this.getOrCreateCart(buyerId);
    const rows = await this.cartItemRepo.findByCartId(cart.id);
    const lines = [];
    for (const row of rows) {
      const variant = await this.variantRepo.findById(row.variantId);
      if (!variant) continue;
      const product = await this.productRepo.findById(variant.productId);
      if (!product || product.deletedAt || product.status !== 'active') continue;
      lines.push({
        cartItemId: row.id,
        variant: {
          id: variant.id,
          productId: variant.productId,
          price: variant.price,
          stockQty: variant.stockQty,
          reservedQty: variant.reservedQty,
          optionValues: variant.optionValues,
        },
        product: {
          id: product.id,
          sellerId: product.sellerId,
          titleFr: product.titleFr,
          titleEn: product.titleEn,
        },
        qty: row.qty,
        priceSnapshot: row.priceSnapshot,
      });
    }
    return lines;
  }

  async addItem(buyerId: string, dto: AddCartItemReq, locale: Locale): Promise<CartDto> {
    const variant = await this.variantRepo.findById(dto.variantId);
    if (!variant) throw new AppError('NOT_FOUND', 404);
    const available = variant.stockQty - variant.reservedQty;
    if (available < dto.qty) throw new AppError('CHECKOUT.OUT_OF_STOCK', 409);
    const product = await this.productRepo.findById(variant.productId);
    if (!product || product.deletedAt || product.status !== 'active') throw new AppError('NOT_FOUND', 404);

    const cart = await this.getOrCreateCart(buyerId);
    const existing = (await this.cartItemRepo.findByCartId(cart.id)).find((i) => i.variantId === dto.variantId);
    if (existing) {
      const newQty = existing.qty + dto.qty;
      if (available < newQty) throw new AppError('CHECKOUT.OUT_OF_STOCK', 409);
      await this.cartItemRepo.update(existing.id, { qty: newQty } as never);
    } else {
      await this.cartItemRepo.create({
        cartId: cart.id,
        variantId: dto.variantId,
        qty: dto.qty,
        priceSnapshot: variant.price,
      } as never);
    }
    return this.buildDto(cart, locale);
  }

  async updateItem(buyerId: string, itemId: string, dto: UpdateCartItemReq, locale: Locale): Promise<CartDto> {
    const cart = await this.getOrCreateCart(buyerId);
    const item = await this.cartItemRepo.findById(itemId);
    if (!item || item.cartId !== cart.id) throw new AppError('NOT_FOUND', 404);
    const variant = await this.variantRepo.findById(item.variantId);
    if (!variant) throw new AppError('NOT_FOUND', 404);
    const available = variant.stockQty - variant.reservedQty;
    if (available < dto.qty) throw new AppError('CHECKOUT.OUT_OF_STOCK', 409);
    await this.cartItemRepo.update(itemId, { qty: dto.qty } as never);
    return this.buildDto(cart, locale);
  }

  async removeItem(buyerId: string, itemId: string, locale: Locale): Promise<CartDto> {
    const cart = await this.getOrCreateCart(buyerId);
    const item = await this.cartItemRepo.findById(itemId);
    if (!item || item.cartId !== cart.id) throw new AppError('NOT_FOUND', 404);
    await this.cartItemRepo.remove(itemId);
    return this.buildDto(cart, locale);
  }

  async applyPromo(buyerId: string, code: string, locale: Locale): Promise<CartDto> {
    const cart = await this.getOrCreateCart(buyerId);
    const dto = await this.buildDto(cart, locale);
    if (dto.items.length === 0) throw new AppError('CART.PROMO_INVALID', 422);

    const promo = await this.promoRepo.findByCode(code);
    if (!promo || !promo.active) throw new AppError('CART.PROMO_INVALID', 422);

    const now = new Date();
    if (promo.startAt && new Date(promo.startAt) > now) throw new AppError('CART.PROMO_EXPIRED', 422);
    if (promo.endAt && new Date(promo.endAt) < now) throw new AppError('CART.PROMO_EXPIRED', 422);
    if (promo.usageLimit != null && promo.usedCount >= promo.usageLimit) {
      throw new AppError('CART.PROMO_USAGE_EXCEEDED', 422);
    }
    if (promo.perUserLimit != null) {
      const used = await this.promoRedemptionRepo.countByPromoAndBuyer(promo.id, buyerId);
      if (used >= promo.perUserLimit) {
        throw new AppError('CART.PROMO_USAGE_EXCEEDED', 422);
      }
    }
    if (promo.minOrder != null && dto.subtotal < promo.minOrder) {
      throw new AppError('CART.PROMO_MIN_NOT_MET', 422);
    }
    if (promo.scope !== 'all') throw new AppError('CART.PROMO_SCOPE_MISMATCH', 422);

    await this.cartRepo.update(cart.id, { promoCode: promo.code, promoId: promo.id } as never);
    return this.buildDto({ ...cart, promoCode: promo.code, promoId: promo.id }, locale);
  }

  async clearPromo(buyerId: string, locale: Locale): Promise<CartDto> {
    const cart = await this.getOrCreateCart(buyerId);
    await this.cartRepo.update(cart.id, { promoCode: null, promoId: null } as never);
    return this.buildDto({ ...cart, promoCode: null, promoId: null }, locale);
  }
}

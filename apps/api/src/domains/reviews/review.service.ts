import { Injectable, Inject } from '@nestjs/common';
import type { ReviewReq, ReviewDto } from '@somba/contracts';
import { REPO } from '../../config/constants';
import type { IReviewRepository, Review } from '../../datasource/interfaces/review.repository.interface';
import type { IOrderItemRepository } from '../../datasource/interfaces/order-item.repository.interface';
import type { IOrderRepository } from '../../datasource/interfaces/order.repository.interface';
import type { IVariantRepository } from '../../datasource/interfaces/variant.repository.interface';
import { AppError } from '../../utils/errors';
import { parsePaging } from '../../utils/pagination';

@Injectable()
export class ReviewService {
  constructor(
    @Inject(REPO.REVIEW) private readonly reviewRepo: IReviewRepository,
    @Inject(REPO.ORDER_ITEM) private readonly orderItemRepo: IOrderItemRepository,
    @Inject(REPO.ORDER) private readonly orderRepo: IOrderRepository,
    @Inject(REPO.VARIANT) private readonly variantRepo: IVariantRepository,
  ) {}

  private toDto(r: Review): ReviewDto {
    return {
      id: r.id,
      productId: r.productId,
      orderItemId: r.orderItemId,
      buyerId: r.buyerId,
      rating: r.rating,
      title: r.title,
      comment: r.comment,
      photo: r.photo,
      status: r.status as 'published' | 'hidden',
      createdAt: r.createdAt,
    };
  }

  async create(buyerId: string, dto: ReviewReq): Promise<ReviewDto> {
    const item = await this.orderItemRepo.findById(dto.orderItemId);
    if (!item) throw new AppError('ORDER.NOT_FOUND', 404);
    const order = await this.orderRepo.findById(item.orderId);
    if (!order || order.buyerId !== buyerId) throw new AppError('ORDER.NOT_FOUND', 404);
    if (item.itemStatus !== 'DELIVERED') throw new AppError('REVIEW.NOT_VERIFIED_PURCHASE', 422);

    const existing = await this.reviewRepo.findByOrderItemAndBuyer(dto.orderItemId, buyerId);
    if (existing) throw new AppError('REVIEW.ALREADY_EXISTS', 409);

    const variant = await this.variantRepo.findById(item.variantId);
    if (!variant || variant.productId !== dto.productId) {
      throw new AppError('REVIEW.PRODUCT_MISMATCH', 422);
    }

    const review = await this.reviewRepo.create({
      productId: dto.productId,
      orderItemId: dto.orderItemId,
      buyerId,
      rating: dto.rating,
      title: dto.title ?? null,
      comment: dto.comment ?? null,
      photo: dto.photo ?? null,
      status: 'published',
      hiddenReason: null,
      updatedAt: null,
    } as never);

    return this.toDto(review);
  }

  async listMine(buyerId: string, query: { page?: string; limit?: string }) {
    const { page, limit } = parsePaging(query);
    const all = await this.reviewRepo.findByBuyer(buyerId);
    const total = all.length;
    const start = (page - 1) * limit;
    const rows = all.slice(start, start + limit).map((r) => this.toDto(r));
    return { rows, total };
  }

  async listForProduct(productId: string, query: { page?: string; limit?: string }) {
    const { page, limit } = parsePaging(query);
    const all = await this.reviewRepo.findByProduct(productId);
    const total = all.length;
    const start = (page - 1) * limit;
    const rows = all.slice(start, start + limit).map((r) => this.toDto(r));
    return { rows, total };
  }

  async adminList(query: { page?: string; limit?: string }) {
    const { page, limit } = parsePaging(query);
    const { rows: all } = await this.reviewRepo.findMany({}, { limit: 500 });
    const total = all.length;
    const start = (page - 1) * limit;
    const rows = all.slice(start, start + limit).map((r) => ({
      id: r.id,
      productId: r.productId,
      productName: r.productId,
      buyerId: r.buyerId,
      buyerName: r.buyerId,
      rating: r.rating,
      body: r.comment ?? r.title ?? '',
      hidden: r.status === 'hidden',
      createdAt: r.createdAt,
    }));
    return { rows, total };
  }

  async hide(reviewId: string, reason?: string): Promise<ReviewDto> {
    const r = await this.reviewRepo.findById(reviewId);
    if (!r) throw new AppError('NOT_FOUND', 404);
    const updated = await this.reviewRepo.update(reviewId, {
      status: 'hidden',
      hiddenReason: reason ?? 'admin_takedown',
      updatedAt: new Date().toISOString(),
    } as never);
    return this.toDto(updated);
  }
}

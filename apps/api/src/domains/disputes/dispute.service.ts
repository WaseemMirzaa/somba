import { Injectable, Inject } from '@nestjs/common';
import type { DisputeReq, DisputeDto } from '@somba/contracts';
import { REPO } from '../../config/constants';
import type { IDisputeRepository, Dispute } from '../../datasource/interfaces/dispute.repository.interface';
import type { IOrderRepository } from '../../datasource/interfaces/order.repository.interface';
import type { IOrderItemRepository } from '../../datasource/interfaces/order-item.repository.interface';
import { NotificationService } from '../notifications/notification.service';
import { AppError } from '../../utils/errors';
import { parsePaging } from '../../utils/pagination';

@Injectable()
export class DisputeService {
  constructor(
    @Inject(REPO.DISPUTE) private readonly disputeRepo: IDisputeRepository,
    @Inject(REPO.ORDER) private readonly orderRepo: IOrderRepository,
    @Inject(REPO.ORDER_ITEM) private readonly orderItemRepo: IOrderItemRepository,
    private readonly notificationService: NotificationService,
  ) {}

  private toDto(d: Dispute): DisputeDto {
    return {
      id: d.id,
      orderId: d.orderId,
      orderItemId: d.orderItemId,
      buyerId: d.buyerId,
      sellerId: d.sellerId,
      status: d.status as DisputeDto['status'],
      messages: d.messages,
      resolution: d.resolution,
      createdAt: d.createdAt,
    };
  }

  async create(buyerId: string, dto: DisputeReq): Promise<DisputeDto> {
    const order = await this.orderRepo.findById(dto.orderId);
    if (!order || order.buyerId !== buyerId) throw new AppError('ORDER.NOT_FOUND', 404);

    let sellerId: string;
    if (dto.orderItemId) {
      const item = await this.orderItemRepo.findById(dto.orderItemId);
      if (!item || item.orderId !== dto.orderId) throw new AppError('ORDER.NOT_FOUND', 404);
      sellerId = item.sellerId;
    } else {
      const items = await this.orderItemRepo.findByOrderId(dto.orderId);
      if (items.length === 0) throw new AppError('ORDER.NOT_FOUND', 404);
      sellerId = items[0].sellerId;
    }

    const open = (await this.disputeRepo.findByOrderAndBuyer(dto.orderId, buyerId)).filter(
      (d) => d.status === 'open' || d.status === 'responded',
    );
    if (open.length > 0) throw new AppError('DISPUTE.ALREADY_OPEN', 409);

    const created = await this.disputeRepo.create({
      orderId: dto.orderId,
      orderItemId: dto.orderItemId ?? null,
      buyerId,
      sellerId,
      status: 'open',
      messages: [{ author: buyerId, body: dto.message, at: new Date().toISOString() }],
      resolution: null,
    } as never);

    await this.notificationService.notify(
      sellerId,
      'dispute_opened',
      { disputeId: created.id, orderId: dto.orderId },
      'in_app',
    );

    return this.toDto(created);
  }

  async list(buyerId: string, query: { status?: string; page?: string; limit?: string }) {
    const { page, limit } = parsePaging(query);
    let all = await this.disputeRepo.findByBuyer(buyerId);
    if (query.status) all = all.filter((d) => d.status === query.status);
    const total = all.length;
    const start = (page - 1) * limit;
    const rows = all.slice(start, start + limit).map((d) => this.toDto(d));
    return { rows, total };
  }

  async getOne(buyerId: string, id: string): Promise<DisputeDto> {
    const d = await this.disputeRepo.findById(id);
    if (!d || d.buyerId !== buyerId) throw new AppError('NOT_FOUND', 404);
    return this.toDto(d);
  }

  // ── Seller-facing ─────────────────────────────────────────────────────

  async listForSeller(sellerId: string, query: { status?: string; page?: string; limit?: string }) {
    const { page, limit } = parsePaging(query);
    let all = await this.disputeRepo.findBySeller(sellerId);
    if (query.status) all = all.filter((d) => d.status === query.status);
    const total = all.length;
    const start = (page - 1) * limit;
    const rows = all.slice(start, start + limit).map((d) => this.toDto(d));
    return { rows, total };
  }

  async respond(sellerId: string, disputeId: string, message: string): Promise<DisputeDto> {
    const d = await this.disputeRepo.findById(disputeId);
    if (!d || d.sellerId !== sellerId) throw new AppError('NOT_FOUND', 404);
    if (d.status === 'resolved') throw new AppError('CONFLICT', 409);

    const updated = await this.disputeRepo.update(d.id, {
      messages: [...d.messages, { author: sellerId, body: message, at: new Date().toISOString() }],
      status: 'responded',
    } as never);

    await this.notificationService.notify(
      d.buyerId,
      'dispute_responded',
      { disputeId: d.id, orderId: d.orderId },
      'in_app',
    );

    return this.toDto(updated);
  }

  async adminList(query: { page?: string; limit?: string }) {
    const { page, limit } = parsePaging(query);
    const { rows: all } = await this.disputeRepo.findMany({}, { limit: 500 });
    const total = all.length;
    const start = (page - 1) * limit;
    const rows = all.slice(start, start + limit).map((d) => this.toDto(d as Dispute));
    return { rows, total };
  }

  async adminResolve(disputeId: string, resolution: string): Promise<DisputeDto> {
    const d = await this.disputeRepo.findById(disputeId);
    if (!d) throw new AppError('NOT_FOUND', 404);
    const updated = await this.disputeRepo.update(disputeId, {
      status: 'resolved',
      resolution,
    } as never);
    return this.toDto(updated);
  }
}

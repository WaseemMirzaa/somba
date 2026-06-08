import { Injectable, Inject } from '@nestjs/common';
import { REPO } from '../../config/constants';
import type { IReturnRepository, Return } from '../../datasource/interfaces/return.repository.interface';
import type { IRefundRepository } from '../../datasource/interfaces/refund.repository.interface';
import type { IOrderItemRepository } from '../../datasource/interfaces/order-item.repository.interface';
import type { IOrderRepository } from '../../datasource/interfaces/order.repository.interface';
import type { IPaymentRepository } from '../../datasource/interfaces/payment.repository.interface';
import type { IPlatformSettingRepository } from '../../datasource/interfaces/platform-setting.repository.interface';
import type { ReturnDto, DispositionReq, ResolveReturnReq } from '@somba/contracts';
import { OrderEngineService } from '../../engine/order-engine.service';
import { NotificationService } from '../notifications/notification.service';
import { AppError } from '../../utils/errors';

@Injectable()
export class ReturnService {
  constructor(
    @Inject(REPO.RETURN) private readonly returnRepo: IReturnRepository,
    @Inject(REPO.REFUND) private readonly refundRepo: IRefundRepository,
    @Inject(REPO.ORDER_ITEM) private readonly orderItemRepo: IOrderItemRepository,
    @Inject(REPO.ORDER) private readonly orderRepo: IOrderRepository,
    @Inject(REPO.PAYMENT) private readonly paymentRepo: IPaymentRepository,
    @Inject(REPO.PLATFORM_SETTING) private readonly settingsRepo: IPlatformSettingRepository,
    private readonly orderEngine: OrderEngineService,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * Buyer requests a return (§2.8 step 1).
   * Guard: item DELIVERED and within 7-day window.
   */
  async requestReturn(
    buyerId: string,
    dto: { orderItemId: string; reason: string; description?: string; photo?: string },
  ): Promise<ReturnDto> {
    const item = await this.orderItemRepo.findById(dto.orderItemId);
    if (!item) throw new AppError('ORDER.NOT_FOUND', 404);

    // Verify buyer owns this order item
    const order = await this.orderRepo.findById(item.orderId);
    if (!order || order.buyerId !== buyerId) throw new AppError('ORDER.NOT_FOUND', 404);

    // Item must be DELIVERED
    // (state-machine will throw STATE.ILLEGAL_TRANSITION if not DELIVERED)
    // Check for duplicate open return
    const existing = await this.returnRepo.findByOrderItemId(dto.orderItemId);
    const openReturn = existing.find((r) =>
      r.status === 'requested' || r.status === 'approved',
    );
    if (openReturn) throw new AppError('CONFLICT', 409);

    // Check 7-day window (window_days from returns_policy setting)
    const policySetting = await this.settingsRepo.getByKey('returns_policy');
    const windowDays: number = ((policySetting?.value as { window_days?: number } | null)?.window_days) ?? 7;
    const windowMs = windowDays * 24 * 60 * 60 * 1000;

    // Delivered time — we need it from the order item. Since item doesn't carry
    // deliveredAt directly, we use item createdAt as a fallback (conservative).
    // In a real DB this would be the task.proof.receivedAt.
    // For mock mode: allow within window using createdAt of the order.
    const itemCreatedAt = new Date(item.createdAt).getTime();
    const now = Date.now();
    if (now > itemCreatedAt + windowMs) {
      throw new AppError('RETURN.WINDOW_EXPIRED', 422);
    }

    // Transition item: DELIVERED → RETURN_REQUESTED
    await this.orderEngine.transition(dto.orderItemId, 'RETURN_REQUEST', { actorId: buyerId });

    const windowExpiresAt = new Date(itemCreatedAt + windowMs).toISOString();

    const ret = await this.returnRepo.create({
      orderId: item.orderId,
      orderItemId: dto.orderItemId,
      reason: dto.reason,
      description: dto.description ?? null,
      photo: dto.photo ?? null,
      status: 'requested',
      disposition: null,
      adminReason: null,
      windowExpiresAt,
    } as never);

    // Notify admin
    await this.notificationService.notify(
      'system',
      'return_requested',
      { returnId: ret.id, orderItemId: dto.orderItemId, reason: dto.reason },
      'in_app',
    );

    return this.toReturnDto(ret);
  }

  /**
   * Buyer gets a single return by id.
   */
  async getReturn(buyerId: string, returnId: string): Promise<ReturnDto> {
    const ret = await this.returnRepo.findById(returnId);
    if (!ret) throw new AppError('NOT_FOUND', 404);

    // Verify ownership
    const order = await this.orderRepo.findById(ret.orderId);
    if (!order || order.buyerId !== buyerId) throw new AppError('NOT_FOUND', 404);

    return this.toReturnDto(ret);
  }

  /**
   * Admin resolves a return (§2.8 step 2): approve or reject.
   */
  async adminResolve(
    actorId: string,
    returnId: string,
    dto: ResolveReturnReq,
  ): Promise<ReturnDto> {
    const ret = await this.returnRepo.findById(returnId);
    if (!ret) throw new AppError('NOT_FOUND', 404);

    const order = await this.orderRepo.findById(ret.orderId);

    if (dto.decision === 'approve') {
      const updated = await this.returnRepo.update(returnId, {
        status: 'approved',
        adminReason: dto.reason ?? null,
      } as never);

      // Notify buyer
      if (order) {
        await this.notificationService.notify(
          order.buyerId,
          'return_resolved',
          { returnId, decision: 'approve' },
          'in_app',
        );
      }

      return this.toReturnDto(updated);
    } else {
      // reject: return to DELIVERED via RETURN_REJECT transition
      await this.orderEngine.transition(ret.orderItemId, 'RETURN_REJECT', { actorId });

      const updated = await this.returnRepo.update(returnId, {
        status: 'rejected',
        adminReason: dto.reason ?? null,
      } as never);

      if (order) {
        await this.notificationService.notify(
          order.buyerId,
          'return_resolved',
          { returnId, decision: 'reject', reason: dto.reason },
          'in_app',
        );
      }

      return this.toReturnDto(updated);
    }
  }

  /**
   * List all returns (admin view).
   */
  async adminListReturns(filter?: { status?: string; page?: number; limit?: number }): Promise<ReturnDto[]> {
    const { rows } = await this.returnRepo.findMany({} as never);
    let filtered = rows as unknown as Return[];
    if (filter?.status) {
      filtered = filtered.filter((r) => r.status === filter.status);
    }
    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 20;
    const offset = (page - 1) * limit;
    return filtered.slice(offset, offset + limit).map(this.toReturnDto);
  }

  /**
   * Warehouse disposition of a returned item (§2.8 step 3).
   */
  async warehouseDisposition(
    actorId: string,
    returnId: string,
    dto: DispositionReq,
  ): Promise<ReturnDto> {
    const ret = await this.returnRepo.findById(returnId);
    if (!ret) throw new AppError('NOT_FOUND', 404);

    // Transition item: RETURN_REQUESTED → RETURNED
    await this.orderEngine.transition(ret.orderItemId, 'RETURN_INTAKE', { actorId });

    if (dto.conditionOk) {
      // Issue refund
      const item = await this.orderItemRepo.findById(ret.orderItemId);
      const payment = item ? await this.paymentRepo.findByOrderId(item.orderId) : null;

      let refundMethod = 'manual';
      if (payment) {
        if (payment.provider === 'stripe') refundMethod = 'stripe';
        else if (payment.provider === 'airtel') refundMethod = 'airtel';
        else if (payment.provider === 'cod') refundMethod = 'manual';
      }

      const refundAmount = item ? item.qty * item.unitPrice : 0;

      await this.refundRepo.create({
        orderId: ret.orderId,
        orderItemId: ret.orderItemId,
        amount: refundAmount,
        reason: `return:${ret.reason}`,
        method: refundMethod,
        status: 'pending',
        processedAt: null,
      } as never);

      // Update return status to refunded
      await this.returnRepo.update(returnId, {
        status: 'refunded',
        disposition: dto.disposition,
      } as never);

      // Transition item: RETURNED → REFUNDED
      await this.orderEngine.transition(ret.orderItemId, 'REFUND', { actorId });

      // Notify buyer
      const order = item ? await this.orderRepo.findById(item.orderId) : null;
      if (order) {
        await this.notificationService.notify(
          order.buyerId,
          'refund_issued',
          { returnId, orderItemId: ret.orderItemId, amount: refundAmount },
          'in_app',
        );
      }

      const finalRet = await this.returnRepo.findById(returnId);
      return this.toReturnDto(finalRet!);
    } else {
      // Condition not ok — no refund; set disposition
      const updated = await this.returnRepo.update(returnId, {
        status: 'returned',
        disposition: dto.disposition,
      } as never);

      // Notify admin
      await this.notificationService.notify(
        actorId,
        'return_requested',
        { returnId, disposition: dto.disposition, conditionOk: false },
        'in_app',
      );

      return this.toReturnDto(updated);
    }
  }

  /**
   * Warehouse list returns (§7.3 returns rows).
   */
  async warehouseListReturns(filter?: { page?: number; limit?: number }): Promise<ReturnDto[]> {
    const { rows } = await this.returnRepo.findMany({} as never);
    const all = rows as unknown as Return[];
    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 20;
    const offset = (page - 1) * limit;
    return all.slice(offset, offset + limit).map(this.toReturnDto);
  }

  private toReturnDto(ret: Return): ReturnDto {
    return {
      id: ret.id,
      orderId: ret.orderId,
      orderItemId: ret.orderItemId,
      reason: ret.reason,
      description: ret.description,
      photo: ret.photo,
      status: ret.status,
      disposition: ret.disposition,
      adminReason: ret.adminReason,
      windowExpiresAt: ret.windowExpiresAt,
      createdAt: ret.createdAt,
    };
  }
}

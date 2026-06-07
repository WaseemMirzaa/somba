import { Injectable, Inject } from '@nestjs/common';
import type { PaymentReq, PaymentDto } from '@somba/contracts';
import { REPO } from '../../config/constants';
import type { IPaymentRepository } from '../../datasource/interfaces/payment.repository.interface';
import type { IOrderRepository } from '../../datasource/interfaces/order.repository.interface';
import type { IOrderItemRepository } from '../../datasource/interfaces/order-item.repository.interface';
import type { IVariantRepository } from '../../datasource/interfaces/variant.repository.interface';
import { OrderEngineService } from '../../engine/order-engine.service';
import { AppError } from '../../utils/errors';

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(REPO.PAYMENT) private readonly paymentRepo: IPaymentRepository,
    @Inject(REPO.ORDER) private readonly orderRepo: IOrderRepository,
    @Inject(REPO.ORDER_ITEM) private readonly orderItemRepo: IOrderItemRepository,
    @Inject(REPO.VARIANT) private readonly variantRepo: IVariantRepository,
    private readonly orderEngine: OrderEngineService,
  ) {}

  async pay(buyerId: string, dto: PaymentReq, idempotencyKey?: string): Promise<PaymentDto> {
    const order = await this.orderRepo.findById(dto.orderId);
    if (!order || order.buyerId !== buyerId) throw new AppError('ORDER.NOT_FOUND', 404);
    if (order.status !== 'PENDING_PAYMENT') throw new AppError('CONFLICT', 409);

    const existing = await this.paymentRepo.findByOrderId(order.id);
    if (existing && existing.status === 'captured') {
      return this.toDto(existing, order.status);
    }

    if (dto.provider === 'stripe' || dto.provider === 'airtel') {
      const payment = await this.paymentRepo.create({
        orderId: order.id,
        provider: dto.provider,
        amount: order.total,
        currency: order.currency,
        status: 'captured',
        txnRef: `mock_${dto.provider}_${Date.now()}`,
        idempotencyKey: idempotencyKey ?? null,
        collectedByRiderId: null,
        codCollectedAt: null,
        codReconciledAt: null,
        codRemittanceId: null,
      } as never);

      const items = await this.orderItemRepo.findByOrderId(order.id);
      for (const item of items) {
        const variant = await this.variantRepo.findById(item.variantId);
        if (variant) {
          await this.variantRepo.update(variant.id, {
            reservedQty: Math.max(0, variant.reservedQty - item.qty),
            stockQty: variant.stockQty - item.qty,
          } as never);
        }
        await this.orderItemRepo.update(item.id, { itemStatus: 'PAID' } as never);
      }
      const statuses = items.map((i) => 'PAID');
      const headline = this.orderEngine.deriveHeadline(statuses);
      await this.orderRepo.update(order.id, {
        status: headline,
        paymentId: payment.id,
        reservationExpiresAt: null,
      } as never);

      return this.toDto(payment, headline);
    }

    if (dto.provider === 'cod') {
      const payment = await this.paymentRepo.create({
        orderId: order.id,
        provider: 'cod',
        amount: order.total,
        currency: order.currency,
        status: 'pending_cod',
        txnRef: null,
        idempotencyKey: idempotencyKey ?? null,
        collectedByRiderId: null,
        codCollectedAt: null,
        codReconciledAt: null,
        codRemittanceId: null,
      } as never);

      const items = await this.orderItemRepo.findByOrderId(order.id);
      for (const item of items) {
        const variant = await this.variantRepo.findById(item.variantId);
        if (variant) {
          await this.variantRepo.update(variant.id, {
            reservedQty: Math.max(0, variant.reservedQty - item.qty),
            stockQty: variant.stockQty - item.qty,
          } as never);
        }
        await this.orderItemRepo.update(item.id, { itemStatus: 'AUTO_PROCESSING' } as never);
      }
      const headline = this.orderEngine.deriveHeadline(items.map(() => 'AUTO_PROCESSING'));
      await this.orderRepo.update(order.id, {
        status: headline,
        paymentId: payment.id,
        reservationExpiresAt: null,
      } as never);

      return this.toDto(payment, headline);
    }

    throw new AppError('PAYMENT.DECLINED', 402);
  }

  private toDto(payment: { id: string; orderId: string; provider: string; amount: number; currency: string; status: string }, orderStatus: string): PaymentDto {
    return {
      id: payment.id,
      orderId: payment.orderId,
      provider: payment.provider,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
      order: { id: payment.orderId, status: orderStatus },
    };
  }
}

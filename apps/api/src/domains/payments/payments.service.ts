import { Injectable, Inject } from '@nestjs/common';
import type { PaymentReq, PaymentDto } from '@somba/contracts';
import { REPO } from '../../config/constants';
import type { IPaymentRepository } from '../../datasource/interfaces/payment.repository.interface';
import type { IOrderRepository } from '../../datasource/interfaces/order.repository.interface';
import type { IOrderItemRepository } from '../../datasource/interfaces/order-item.repository.interface';
import type { IVariantRepository } from '../../datasource/interfaces/variant.repository.interface';
import { OrderEngineService } from '../../engine/order-engine.service';
import { FulfilmentService } from '../fulfilment/fulfilment.service';
import { AppError } from '../../utils/errors';

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(REPO.PAYMENT) private readonly paymentRepo: IPaymentRepository,
    @Inject(REPO.ORDER) private readonly orderRepo: IOrderRepository,
    @Inject(REPO.ORDER_ITEM) private readonly orderItemRepo: IOrderItemRepository,
    @Inject(REPO.VARIANT) private readonly variantRepo: IVariantRepository,
    private readonly orderEngine: OrderEngineService,
    private readonly fulfilment: FulfilmentService,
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
        // Keep the variant stock decrement verbatim (reservedQty AND stockQty)
        const variant = await this.variantRepo.findById(item.variantId);
        if (variant) {
          await this.variantRepo.update(variant.id, {
            reservedQty: Math.max(0, variant.reservedQty - item.qty),
            stockQty: variant.stockQty - item.qty,
          } as never);
        }
        // Route through guarded transition() — engine recomputes headline per item
        await this.orderEngine.transition(item.id, 'PAYMENT_CAPTURED', { actorId: buyerId });
      }
      // Persist paymentId + clear reservation; headline is owned by transition()
      await this.orderRepo.update(order.id, {
        paymentId: payment.id,
        reservationExpiresAt: null,
      } as never);

      // Fan-out: advance items to AWAITING_SELLER_CONFIRMATION
      await this.fulfilment.autoProcess(order.id);

      // Re-read order status after fan-out recomputed the headline
      const fresh = await this.orderRepo.findById(order.id);
      return this.toDto(payment, fresh!.status);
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
        // Keep the COD variant stock-commit verbatim (P2 fix — COD commits stock at payment-time)
        const variant = await this.variantRepo.findById(item.variantId);
        if (variant) {
          await this.variantRepo.update(variant.id, {
            reservedQty: Math.max(0, variant.reservedQty - item.qty),
            stockQty: variant.stockQty - item.qty,
          } as never);
        }
        // Route through guarded transition() — engine recomputes headline per item
        await this.orderEngine.transition(item.id, 'COD_PLACED', { actorId: buyerId });
      }
      // Persist paymentId + clear reservation; headline is owned by transition()
      await this.orderRepo.update(order.id, {
        paymentId: payment.id,
        reservationExpiresAt: null,
      } as never);

      // Fan-out: advance items to AWAITING_SELLER_CONFIRMATION
      await this.fulfilment.autoProcess(order.id);

      // Re-read order status after fan-out recomputed the headline
      const fresh = await this.orderRepo.findById(order.id);
      return this.toDto(payment, fresh!.status);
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

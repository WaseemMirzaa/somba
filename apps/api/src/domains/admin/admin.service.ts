import { Injectable, Inject } from '@nestjs/common';
import type { ReturnDto, OverrideReq, ResolveReturnReq, CodRemittanceDto } from '@somba/contracts';
import { ReturnService } from '../fulfilment/return.service';
import { CodReconciliationService } from '../finance/cod-reconciliation.service';
import { PayoutService } from '../finance/payout.service';
import { AnalyticsService } from '../finance/analytics.service';
import type { AdminAnalyticsQuery, PayoutRejectReq } from '@somba/contracts';
import { OrderEngineService } from '../../engine/order-engine.service';
import { AppError } from '../../utils/errors';
import { REPO } from '../../config/constants';
import type { IOrderItemRepository } from '../../datasource/interfaces/order-item.repository.interface';

@Injectable()
export class AdminService {
  constructor(
    private readonly returnService: ReturnService,
    private readonly codReconciliation: CodReconciliationService,
    private readonly payoutService: PayoutService,
    private readonly analyticsService: AnalyticsService,
    private readonly orderEngine: OrderEngineService,
    @Inject(REPO.ORDER_ITEM) private readonly orderItemRepo: IOrderItemRepository,
  ) {}

  /**
   * Admin resolve a return (approve/reject) — §2.8 step 2.
   */
  async resolveReturn(actorId: string, returnId: string, dto: ResolveReturnReq): Promise<ReturnDto> {
    return this.returnService.adminResolve(actorId, returnId, dto);
  }

  /**
   * Admin list all returns — §7.4.
   */
  async listReturns(filter?: { status?: string; page?: number; limit?: number }): Promise<ReturnDto[]> {
    return this.returnService.adminListReturns(filter);
  }

  /**
   * Admin override order item status (arch §6.3 bypass) — §7.4.
   * Uses OrderEngineService.override() which bypasses the guard table.
   * Audit is applied by the controller's @Audit decorator.
   */
  async overrideOrder(actorId: string, orderId: string, dto: OverrideReq) {
    const item = await this.orderItemRepo.findById(dto.orderItemId);
    if (!item) throw new AppError('NOT_FOUND', 404);
    if (item.orderId !== orderId) throw new AppError('NOT_FOUND', 404);

    await this.orderEngine.override(dto.orderItemId, dto.toStatus, { actorId }, dto.reason);

    // Re-read the updated item and return it
    const updated = await this.orderItemRepo.findById(dto.orderItemId);
    return updated!;
  }

  /**
   * Admin list COD remittances — §7.4.
   */
  async listCodRemittances(filter?: { status?: string; page?: number; limit?: number }): Promise<CodRemittanceDto[]> {
    return this.codReconciliation.listRemittances(filter);
  }

  listPayouts(query: { status?: string; page?: string; limit?: string }) {
    return this.payoutService.listAdmin(query);
  }

  approvePayout(actorId: string, payoutId: string) {
    return this.payoutService.approve(actorId, payoutId);
  }

  payPayout(payoutId: string) {
    return this.payoutService.markPaid(payoutId);
  }

  rejectPayout(payoutId: string, dto: PayoutRejectReq) {
    return this.payoutService.reject(payoutId, dto);
  }

  getAnalytics(query: AdminAnalyticsQuery) {
    return this.analyticsService.adminAnalytics(query);
  }
}

import { Injectable } from '@nestjs/common';
import type { ReturnDto, OverrideReq, OrderDto } from '@somba/contracts';
import { ReturnService } from '../fulfilment/return.service';
import { OrderEngineService } from '../../engine/order-engine.service';
import type { ResolveReturnReq } from '@somba/contracts';
import { AppError } from '../../utils/errors';
import { Inject } from '@nestjs/common';
import { REPO } from '../../config/constants';
import type { IOrderItemRepository } from '../../datasource/interfaces/order-item.repository.interface';
import type { ICodRemittanceRepository, CodRemittance } from '../../datasource/interfaces/cod-remittance.repository.interface';

@Injectable()
export class AdminService {
  constructor(
    private readonly returnService: ReturnService,
    private readonly orderEngine: OrderEngineService,
    @Inject(REPO.ORDER_ITEM) private readonly orderItemRepo: IOrderItemRepository,
    @Inject(REPO.COD_REMITTANCE) private readonly codRemittanceRepo: ICodRemittanceRepository,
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

    // Re-read the updated item and return minimal response
    const updated = await this.orderItemRepo.findById(dto.orderItemId);
    return updated!;
  }

  /**
   * Admin list COD remittances — §7.4.
   */
  async listCodRemittances(filter?: { status?: string; page?: number; limit?: number }): Promise<CodRemittance[]> {
    const { rows: all } = await this.codRemittanceRepo.findMany({} as never);
    let filtered = all as unknown as CodRemittance[];
    if (filter?.status) {
      filtered = filtered.filter((r) => r.status === filter.status);
    }
    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 20;
    const offset = (page - 1) * limit;
    return filtered.slice(offset, offset + limit);
  }
}

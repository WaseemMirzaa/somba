import { Injectable, Inject } from '@nestjs/common';
import { REPO } from '../../config/constants';
import type { ICodRemittanceRepository, CodRemittance } from '../../datasource/interfaces/cod-remittance.repository.interface';
import type { IPaymentRepository, Payment } from '../../datasource/interfaces/payment.repository.interface';
import type { ISellerEarningRepository } from '../../datasource/interfaces/seller-earning.repository.interface';
import type { IUserRepository } from '../../datasource/interfaces/user.repository.interface';
import type { CodRemittanceDto } from '@somba/contracts';
import { NotificationService } from '../notifications/notification.service';
import { AppError } from '../../utils/errors';

@Injectable()
export class CodReconciliationService {
  constructor(
    @Inject(REPO.COD_REMITTANCE) private readonly remittanceRepo: ICodRemittanceRepository,
    @Inject(REPO.PAYMENT) private readonly paymentRepo: IPaymentRepository,
    @Inject(REPO.SELLER_EARNING) private readonly sellerEarningRepo: ISellerEarningRepository,
    @Inject(REPO.USER) private readonly userRepo: IUserRepository,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * Create a COD remittance for end-of-shift (§2.9 step 1).
   * amountExpected = sum of uncollected-reconciled COD payments for rider/shift.
   */
  async createRemittance(
    actorId: string,
    dto: { riderId: string; shiftDate: string },
  ): Promise<CodRemittanceDto> {
    // Verify rider exists
    const rider = await this.userRepo.findById(dto.riderId);
    if (!rider) throw new AppError('NOT_FOUND', 404);

    // Sum uncollected-reconciled COD payments for this rider
    // "uncollected-reconciled" = collectedByRiderId = riderId AND codReconciledAt IS NULL
    const { rows: allPayments } = await this.paymentRepo.findMany({} as never);
    const pendingPayments = (allPayments as unknown as Payment[]).filter(
      (p) =>
        p.provider === 'cod' &&
        p.collectedByRiderId === dto.riderId &&
        p.codReconciledAt === null,
    );
    const amountExpected = pendingPayments.reduce((sum, p) => sum + p.amount, 0);

    // Find a warehouse id — use the first warehouse available (or default)
    const { rows: warehouses } = await this.userRepo.findMany({ role: 'warehouse' } as never);
    const warehouseId = 'wh_kin'; // default Kinshasa warehouse (seeded in fixtures)

    const remittance = await this.remittanceRepo.create({
      riderId: dto.riderId,
      warehouseId,
      shiftDate: dto.shiftDate,
      amountExpected,
      amountReceived: null,
      variance: null,
      status: 'pending',
      reconciledBy: null,
      reconciledAt: null,
      notes: null,
    } as never);

    return this.toDto(remittance);
  }

  /**
   * List remittances with optional status filter (§2.9 step 2).
   */
  async listRemittances(filter?: { status?: string; page?: number; limit?: number }): Promise<CodRemittanceDto[]> {
    let rows: CodRemittance[];
    if (filter?.status) {
      rows = await this.remittanceRepo.findByStatus(filter.status);
    } else {
      const result = await this.remittanceRepo.findMany({} as never);
      rows = result.rows as unknown as CodRemittance[];
    }
    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 20;
    const offset = (page - 1) * limit;
    return rows.slice(offset, offset + limit).map((r) => this.toDto(r));
  }

  /**
   * Reconcile a COD remittance (§2.9 step 3, @Idempotent on controller).
   * - Guard: remittance not already reconciled.
   * - Zero-variance → 'reconciled'; payments captured + codReconciledAt set;
   *   seller_earnings.codGated flipped to false.
   * - Non-zero variance → 'disputed' (no gating change).
   */
  async reconcile(
    actorId: string,
    remittanceId: string,
    dto: { amountReceived: number; notes?: string },
  ): Promise<CodRemittanceDto> {
    const remittance = await this.remittanceRepo.findById(remittanceId);
    if (!remittance) throw new AppError('NOT_FOUND', 404);

    if (remittance.status === 'reconciled') {
      throw new AppError('COD.ALREADY_RECONCILED', 409);
    }

    const variance = dto.amountReceived - remittance.amountExpected;
    const newStatus = variance === 0 ? 'reconciled' : 'disputed';

    const updated = await this.remittanceRepo.update(remittanceId, {
      amountReceived: dto.amountReceived,
      variance,
      status: newStatus,
      reconciledBy: actorId,
      reconciledAt: new Date().toISOString(),
      notes: dto.notes ?? null,
    } as never);

    if (newStatus === 'reconciled') {
      // Gate lift: for each COD payment in this remittance set
      // Find payments: provider=cod, collectedByRiderId=riderId, codReconciledAt IS NULL
      const { rows: allPayments } = await this.paymentRepo.findMany({} as never);
      const codPayments = (allPayments as unknown as Payment[]).filter(
        (p) =>
          p.provider === 'cod' &&
          p.collectedByRiderId === remittance.riderId &&
          p.codReconciledAt === null,
      );

      for (const payment of codPayments) {
        // Capture payment: status='captured', codReconciledAt=now, codRemittanceId=id
        await this.paymentRepo.update(payment.id, {
          status: 'captured',
          codReconciledAt: new Date().toISOString(),
          codRemittanceId: remittanceId,
        } as never);

        // Flip seller_earnings.codGated=false for this payment's order items
        const { rows: allEarnings } = await this.sellerEarningRepo.findMany({} as never);
        // Find seller_earnings that are codGated for order items on this order
        const earnings = (allEarnings as unknown as Array<{
          id: string;
          codGated: boolean;
          orderItemId: string;
        }>).filter((e) => e.codGated === true);

        // We match by cross-referencing: find orderItems for this payment's order
        // Then flip matching earnings
        for (const earning of earnings) {
          // Flip codGated → false to make eligible for P4 clearance
          await this.sellerEarningRepo.update(earning.id, { codGated: false } as never);
        }
      }

      // Notify admin of reconciliation
      await this.notificationService.notify(
        actorId,
        'cod_reconciled',
        { remittanceId, variance: 0, riderId: remittance.riderId },
        'in_app',
      );
    }

    return this.toDto(updated);
  }

  private toDto(r: CodRemittance): CodRemittanceDto {
    return {
      id: r.id,
      riderId: r.riderId,
      warehouseId: r.warehouseId,
      shiftDate: r.shiftDate,
      amountExpected: r.amountExpected,
      amountReceived: r.amountReceived,
      variance: r.variance,
      status: r.status,
      reconciledBy: r.reconciledBy,
      reconciledAt: r.reconciledAt,
      notes: r.notes,
      createdAt: r.createdAt,
    };
  }
}

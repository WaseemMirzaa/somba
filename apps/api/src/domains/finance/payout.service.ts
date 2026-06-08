import { Injectable, Inject } from '@nestjs/common';
import type { PayoutDto, PayoutRejectReq, SellerPayoutsDto } from '@somba/contracts';
import { REPO } from '../../config/constants';
import type { IPayoutRepository, Payout } from '../../datasource/interfaces/payout.repository.interface';
import type { ISellerEarningRepository } from '../../datasource/interfaces/seller-earning.repository.interface';
import type { ISellerProfileRepository } from '../../datasource/interfaces/seller-profile.repository.interface';
import type { IPlatformSettingRepository } from '../../datasource/interfaces/platform-setting.repository.interface';
import { NotificationService } from '../notifications/notification.service';
import { SellerEarningService } from './seller-earning.service';
import { AppError } from '../../utils/errors';
import { round2 } from '../../utils/money';
import { parsePaging } from '../../utils/pagination';

@Injectable()
export class PayoutService {
  constructor(
    @Inject(REPO.PAYOUT) private readonly payoutRepo: IPayoutRepository,
    @Inject(REPO.SELLER_EARNING) private readonly earningRepo: ISellerEarningRepository,
    @Inject(REPO.SELLER_PROFILE) private readonly sellerProfileRepo: ISellerProfileRepository,
    @Inject(REPO.PLATFORM_SETTING) private readonly settingsRepo: IPlatformSettingRepository,
    private readonly sellerEarnings: SellerEarningService,
    private readonly notificationService: NotificationService,
  ) {}

  private async num(key: string, field: string, fallback: number): Promise<number> {
    const s = await this.settingsRepo.getByKey(key);
    const v = (s?.value as Record<string, number> | undefined)?.[field];
    return typeof v === 'number' ? v : fallback;
  }

  toDto(p: Payout): PayoutDto {
    return {
      id: p.id,
      sellerId: p.sellerId,
      amount: p.amount,
      fee: p.fee,
      status: p.status as PayoutDto['status'],
      method: p.method,
      rejectReason: p.rejectReason,
      requestedAt: p.requestedAt,
      approvedBy: p.approvedBy,
      paidAt: p.paidAt,
    };
  }

  async requestPayout(sellerId: string): Promise<PayoutDto> {
    const clearable = await this.earningRepo.findClearableForPayout(sellerId);
    const available = round2(clearable.reduce((s, e) => s + e.net, 0));
    const min = await this.num('payout_schedule', 'min_payout_usd', 10);
    if (available < min) throw new AppError('PAYOUT.BELOW_MINIMUM', 422);
    if (available <= 0) throw new AppError('PAYOUT.NOTHING_TO_REQUEST', 422);

    const profile = await this.sellerProfileRepo.findOne({ userId: sellerId } as never);
    const payout = await this.payoutRepo.create({
      sellerId,
      amount: available,
      fee: 0,
      status: 'requested',
      method: profile?.payoutDetails ?? null,
      rejectReason: null,
      requestedAt: new Date().toISOString(),
      approvedBy: null,
      paidAt: null,
    } as never);

    for (const e of clearable) {
      await this.earningRepo.update(e.id, { payoutId: payout.id } as never);
    }

    await this.notificationService.notify(
      sellerId,
      'payout_requested',
      { payoutId: payout.id, amount: available },
      'in_app',
    );

    return this.toDto(payout);
  }

  async getSellerPayouts(sellerId: string): Promise<SellerPayoutsDto> {
    const balance = await this.sellerEarnings.balanceForSeller(sellerId);
    const payouts = await this.payoutRepo.findBySeller(sellerId);
    payouts.sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
    return { balance, payouts: payouts.map((p) => this.toDto(p)) };
  }

  async listAdmin(query: { status?: string; page?: string; limit?: string }) {
    const { page, limit } = parsePaging(query);
    let rows = query.status
      ? await this.payoutRepo.findByStatus(query.status)
      : (await this.payoutRepo.findMany({}, { limit: 500 })).rows;
    const total = rows.length;
    const start = (page - 1) * limit;
    return { rows: rows.slice(start, start + limit).map((p) => this.toDto(p)), total };
  }

  async approve(actorId: string, payoutId: string): Promise<PayoutDto> {
    const p = await this.payoutRepo.findById(payoutId);
    if (!p) throw new AppError('NOT_FOUND', 404);
    if (p.status !== 'requested') throw new AppError('STATE.ILLEGAL_TRANSITION', 409);
    const updated = await this.payoutRepo.update(payoutId, {
      status: 'approved',
      approvedBy: actorId,
    } as never);
    await this.notificationService.notify(p.sellerId, 'payout_approved', { payoutId }, 'in_app');
    return this.toDto(updated);
  }

  async markPaid(payoutId: string): Promise<PayoutDto> {
    const p = await this.payoutRepo.findById(payoutId);
    if (!p) throw new AppError('NOT_FOUND', 404);
    if (p.status !== 'approved') throw new AppError('STATE.ILLEGAL_TRANSITION', 409);
    const now = new Date().toISOString();
    const updated = await this.payoutRepo.update(payoutId, { status: 'paid', paidAt: now } as never);
    const earnings = await this.earningRepo.findByPayoutId(payoutId);
    for (const e of earnings) {
      await this.earningRepo.update(e.id, { status: 'paid' } as never);
    }
    await this.notificationService.notify(p.sellerId, 'payout_paid', { payoutId }, 'in_app');
    return this.toDto(updated);
  }

  async reject(payoutId: string, dto: PayoutRejectReq): Promise<PayoutDto> {
    const p = await this.payoutRepo.findById(payoutId);
    if (!p) throw new AppError('NOT_FOUND', 404);
    if (p.status !== 'requested') throw new AppError('STATE.ILLEGAL_TRANSITION', 409);
    const updated = await this.payoutRepo.update(payoutId, {
      status: 'rejected',
      rejectReason: dto.reason,
    } as never);
    const earnings = await this.earningRepo.findByPayoutId(payoutId);
    for (const e of earnings) {
      await this.earningRepo.update(e.id, { payoutId: null } as never);
    }
    await this.notificationService.notify(
      p.sellerId,
      'payout_rejected',
      { payoutId, reason: dto.reason },
      'in_app',
    );
    return this.toDto(updated);
  }
}

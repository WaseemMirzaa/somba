import { Injectable, Inject } from '@nestjs/common';
import type { SellerEarningDto } from '@somba/contracts';
import { REPO } from '../../config/constants';
import type { ISellerEarningRepository, SellerEarning } from '../../datasource/interfaces/seller-earning.repository.interface';
import type { IPlatformSettingRepository } from '../../datasource/interfaces/platform-setting.repository.interface';
import type { OrderItem } from '../../datasource/interfaces/order-item.repository.interface';
import type { Payment } from '../../datasource/interfaces/payment.repository.interface';
import { CommissionService } from './commission.service';
import { round2 } from '../../utils/money';
import { parsePaging } from '../../utils/pagination';

@Injectable()
export class SellerEarningService {
  constructor(
    @Inject(REPO.SELLER_EARNING) private readonly earningRepo: ISellerEarningRepository,
    @Inject(REPO.PLATFORM_SETTING) private readonly settingsRepo: IPlatformSettingRepository,
    private readonly commission: CommissionService,
  ) {}

  private async num(key: string, field: string, fallback: number): Promise<number> {
    const s = await this.settingsRepo.getByKey(key);
    const v = (s?.value as Record<string, number> | undefined)?.[field];
    return typeof v === 'number' ? v : fallback;
  }

  toDto(e: SellerEarning): SellerEarningDto {
    return {
      id: e.id,
      sellerId: e.sellerId,
      orderItemId: e.orderItemId,
      gross: e.gross,
      commission: e.commission,
      net: e.net,
      status: e.status as SellerEarningDto['status'],
      codGated: e.codGated,
      clearedAt: e.clearedAt,
      payoutId: e.payoutId,
      createdAt: e.createdAt,
    };
  }

  async accrueOnDelivery(item: OrderItem, payment: Payment | null): Promise<SellerEarning> {
    const gross = round2(item.qty * item.unitPrice);
    const rate = await this.commission.rateFor(item.sellerId);
    const commissionAmt = round2(gross * rate / 100);
    const net = round2(gross - commissionAmt);
    const isCod = payment?.provider === 'cod';
    return this.earningRepo.create({
      sellerId: item.sellerId,
      orderItemId: item.id,
      gross,
      commission: commissionAmt,
      net,
      status: 'pending',
      codGated: isCod,
      codOrigin: isCod,
      clearedAt: null,
      payoutId: null,
    } as never);
  }

  async sweepClearances(now: Date): Promise<{ swept: number }> {
    const clearanceHours = await this.num('payout_schedule', 'clearance_hours', 48);
    const codDays = await this.num('cod_clearance_days', 'days', 15);
    const pending = await this.earningRepo.findByStatus('pending');
    let swept = 0;
    for (const row of pending) {
      if (row.codGated) continue;
      const ageMs = now.getTime() - new Date(row.createdAt).getTime();
      const requiredMs = row.codOrigin
        ? codDays * 24 * 3600 * 1000
        : clearanceHours * 3600 * 1000;
      if (ageMs >= requiredMs) {
        await this.earningRepo.update(row.id, {
          status: 'cleared',
          clearedAt: now.toISOString(),
        } as never);
        swept++;
      }
    }
    return { swept };
  }

  async listForSeller(
    sellerId: string,
    query: { status?: string; page?: string; limit?: string },
  ): Promise<{ rows: SellerEarningDto[]; total: number }> {
    const { page, limit } = parsePaging(query);
    let rows = await this.earningRepo.findBySeller(sellerId);
    if (query.status) rows = rows.filter((r) => r.status === query.status);
    const total = rows.length;
    const start = (page - 1) * limit;
    return {
      rows: rows.slice(start, start + limit).map((r) => this.toDto(r)),
      total,
    };
  }

  async balanceForSeller(sellerId: string) {
    const rows = await this.earningRepo.findBySeller(sellerId);
    let pending = 0;
    let cleared = 0;
    for (const r of rows) {
      if (r.status === 'pending') pending += r.net;
      if (r.status === 'cleared' && !r.payoutId) cleared += r.net;
    }
    return {
      pending: round2(pending),
      cleared: round2(cleared),
      requestable: round2(cleared),
    };
  }
}

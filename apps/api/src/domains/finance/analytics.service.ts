import { Injectable, Inject } from '@nestjs/common';
import type { AdminAnalyticsDto, AdminAnalyticsQuery, SellerAnalyticsDto, SellerAnalyticsQuery } from '@somba/contracts';
import { REPO } from '../../config/constants';
import type { IOrderRepository } from '../../datasource/interfaces/order.repository.interface';
import type { ISellerEarningRepository } from '../../datasource/interfaces/seller-earning.repository.interface';
import type { IPaymentRepository } from '../../datasource/interfaces/payment.repository.interface';
import type { IPayoutRepository } from '../../datasource/interfaces/payout.repository.interface';
import { round2 } from '../../utils/money';

@Injectable()
export class AnalyticsService {
  constructor(
    @Inject(REPO.ORDER) private readonly orderRepo: IOrderRepository,
    @Inject(REPO.SELLER_EARNING) private readonly earningRepo: ISellerEarningRepository,
    @Inject(REPO.PAYMENT) private readonly paymentRepo: IPaymentRepository,
    @Inject(REPO.PAYOUT) private readonly payoutRepo: IPayoutRepository,
  ) {}

  private windowStart(period: 'day' | 'week' | 'month'): Date {
    const now = Date.now();
    const ms =
      period === 'day' ? 24 * 3600 * 1000 : period === 'week' ? 7 * 24 * 3600 * 1000 : 30 * 24 * 3600 * 1000;
    return new Date(now - ms);
  }

  private inWindow(iso: string, start: Date): boolean {
    return new Date(iso) >= start;
  }

  async adminAnalytics(query: AdminAnalyticsQuery): Promise<AdminAnalyticsDto> {
    const start = this.windowStart(query.period);
    const { rows: orders } = await this.orderRepo.findMany({}, { limit: 500 });
    const filtered = orders.filter((o) => {
      if (!this.inWindow(o.createdAt, start)) return false;
      if (query.city) {
        const city = (o.addressSnapshot as { city?: string })?.city;
        if (city !== query.city) return false;
      }
      return true;
    });

    const revenueStatuses = new Set(['DELIVERED', 'PARTIALLY_REFUNDED']);
    const revenueOrders = filtered.filter((o) => revenueStatuses.has(o.status));
    const gmv = round2(revenueOrders.reduce((s, o) => s + o.total, 0));

    const { rows: earnings } = await this.earningRepo.findMany({}, { limit: 1000 });
    const commissionEarned = round2(
      earnings
        .filter((e) => this.inWindow(e.createdAt, start))
        .reduce((s, e) => s + e.commission, 0),
    );

    const { rows: payouts } = await this.payoutRepo.findMany({}, { limit: 500 });
    const payoutsPaid = round2(
      payouts
        .filter((p) => p.status === 'paid' && p.paidAt && this.inWindow(p.paidAt, start))
        .reduce((s, p) => s + p.amount, 0),
    );

    const { rows: payments } = await this.paymentRepo.findMany({}, { limit: 500 });
    const codOutstanding = round2(
      payments
        .filter((p) => p.provider === 'cod' && p.status === 'pending_cod')
        .reduce((s, p) => s + p.amount, 0),
    );

    const byStatus: Record<string, number> = {};
    for (const o of filtered) {
      byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
    }

    return {
      period: query.period,
      city: query.city ?? null,
      gmv,
      orderCount: revenueOrders.length,
      commissionEarned,
      payoutsPaid,
      codOutstanding,
      byStatus,
    };
  }

  async sellerAnalytics(sellerId: string, query: SellerAnalyticsQuery): Promise<SellerAnalyticsDto> {
    const start = this.windowStart(query.period);
    const rows = (await this.earningRepo.findBySeller(sellerId)).filter((e) =>
      this.inWindow(e.createdAt, start),
    );
    const all = await this.earningRepo.findBySeller(sellerId);
    let pendingClearance = 0;
    let availableForPayout = 0;
    for (const e of all) {
      if (e.status === 'pending') pendingClearance += e.net;
      if (e.status === 'cleared' && !e.payoutId) availableForPayout += e.net;
    }
    return {
      period: query.period,
      grossSales: round2(rows.reduce((s, e) => s + e.gross, 0)),
      commissionPaid: round2(rows.reduce((s, e) => s + e.commission, 0)),
      netEarned: round2(rows.reduce((s, e) => s + e.net, 0)),
      itemsSold: rows.length,
      pendingClearance: round2(pendingClearance),
      availableForPayout: round2(availableForPayout),
    };
  }
}

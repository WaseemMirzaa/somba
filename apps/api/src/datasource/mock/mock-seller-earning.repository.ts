import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { SellerEarning, ISellerEarningRepository } from '../interfaces/seller-earning.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockSellerEarningRepository extends MockBaseRepository<SellerEarning> implements ISellerEarningRepository {
  constructor(store: MockStore) {
    super(store, 'seller_earnings', ID_PREFIX.earning);
  }

  async findBySeller(sellerId: string): Promise<SellerEarning[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['sellerId'] === sellerId,
    ) as unknown as SellerEarning[];
  }

  async findByOrderItemId(orderItemId: string): Promise<SellerEarning[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['orderItemId'] === orderItemId,
    ) as unknown as SellerEarning[];
  }

  async findByStatus(status: string): Promise<SellerEarning[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['status'] === status,
    ) as unknown as SellerEarning[];
  }

  async findClearableForPayout(sellerId: string): Promise<SellerEarning[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['sellerId'] === sellerId && r['status'] === 'cleared' && r['payoutId'] === null,
    ) as unknown as SellerEarning[];
  }

  async findByPayoutId(payoutId: string): Promise<SellerEarning[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['payoutId'] === payoutId,
    ) as unknown as SellerEarning[];
  }
}

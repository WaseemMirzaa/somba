import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Dispute, IDisputeRepository } from '../interfaces/dispute.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockDisputeRepository extends MockBaseRepository<Dispute> implements IDisputeRepository {
  constructor(store: MockStore) {
    super(store, 'disputes', ID_PREFIX.dispute);
  }

  async findByBuyer(buyerId: string): Promise<Dispute[]> {
    await this.tick();
    return Array.from(this.map.values()).filter((r) => r['buyerId'] === buyerId) as unknown as Dispute[];
  }

  async findBySeller(sellerId: string): Promise<Dispute[]> {
    await this.tick();
    return Array.from(this.map.values()).filter((r) => r['sellerId'] === sellerId) as unknown as Dispute[];
  }

  async findByOrderAndBuyer(orderId: string, buyerId: string): Promise<Dispute[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => r['orderId'] === orderId && r['buyerId'] === buyerId,
    ) as unknown as Dispute[];
  }
}

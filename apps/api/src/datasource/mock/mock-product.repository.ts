import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Product, IProductRepository } from '../interfaces/product.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockProductRepository extends MockBaseRepository<Product> implements IProductRepository {
  constructor(store: MockStore) {
    super(store, 'products', ID_PREFIX.product);
  }

  async search(
    q: string,
    opts?: { page?: number; limit?: number; categoryId?: string },
  ): Promise<{ rows: Product[]; total: number }> {
    await this.tick();
    const ql = q.toLowerCase();
    let rows = Array.from(this.map.values()).filter((r) => {
      if (r['deletedAt'] || r['status'] !== 'active') return false;
      if (opts?.categoryId && r['categoryId'] !== opts.categoryId) return false;
      const fr = String(r['titleFr'] ?? '').toLowerCase();
      const en = String(r['titleEn'] ?? '').toLowerCase();
      return fr.includes(ql) || en.includes(ql);
    }) as unknown as Product[];
    const total = rows.length;
    const page = Math.max(1, opts?.page ?? 1);
    const limit = Math.min(100, Math.max(1, opts?.limit ?? 20));
    rows = rows.slice((page - 1) * limit, page * limit);
    return { rows, total };
  }
}

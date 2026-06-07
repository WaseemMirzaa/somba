import type { IBaseRepository } from '../interfaces/base.repository.interface';
import { newId } from '../../utils/ids';
import type { MockStore } from './mock-store';

/**
 * Generic in-memory implementation of IBaseRepository<T>.
 * Subclasses pass their table name and ID prefix to the constructor.
 * Soft-delete is implemented by setting deletedAt on the row.
 */
export class MockBaseRepository<T extends object>
  implements IBaseRepository<T>
{
  protected readonly tableName: string;
  protected readonly prefix: string;
  protected readonly store: MockStore;

  constructor(store: MockStore, tableName: string, prefix: string) {
    this.store = store;
    this.tableName = tableName;
    this.prefix = prefix;
  }

  protected get map(): Map<string, Record<string, unknown>> {
    return this.store.table(this.tableName);
  }

  protected async tick(): Promise<void> {
    await this.store.delay();
  }

  async findById(id: string): Promise<T | null> {
    await this.tick();
    const row = this.map.get(id);
    if (!row || row['deletedAt']) return null;
    return row as T;
  }

  async findOne(where: Partial<T>): Promise<T | null> {
    await this.tick();
    for (const row of this.map.values()) {
      if (row['deletedAt']) continue;
      if (this.matches(row, where)) return row as T;
    }
    return null;
  }

  async findMany(
    where?: Partial<T>,
    opts?: { page?: number; limit?: number; sort?: string },
  ): Promise<{ rows: T[]; total: number }> {
    await this.tick();

    let rows = Array.from(this.map.values()).filter((r) => !r['deletedAt']);

    if (where && Object.keys(where).length > 0) {
      rows = rows.filter((r) => this.matches(r, where));
    }

    if (opts?.sort) {
      const [field, dir] = opts.sort.split(':');
      rows.sort((a, b) => {
        const av = a[field];
        const bv = b[field];
        const cmp = av === bv ? 0 : av! < bv! ? -1 : 1;
        return dir === 'desc' ? -cmp : cmp;
      });
    }

    const total = rows.length;
    const page = Math.max(1, opts?.page ?? 1);
    const limit = Math.min(100, Math.max(1, opts?.limit ?? 20));
    const start = (page - 1) * limit;
    const paged = rows.slice(start, start + limit);

    return { rows: paged as T[], total };
  }

  async create(entity: Omit<T, 'id' | 'createdAt'> & { id?: string }): Promise<T> {
    await this.tick();
    const id = (entity as Record<string, unknown>)['id']
      ? String((entity as Record<string, unknown>)['id'])
      : newId(this.prefix);
    const now = new Date().toISOString();
    const row: Record<string, unknown> = { ...entity, id, createdAt: now };
    this.map.set(id, row);
    this.store.flush(this.tableName);
    return row as T;
  }

  async update(id: string, patch: Partial<T>): Promise<T> {
    await this.tick();
    const existing = this.map.get(id);
    if (!existing || existing['deletedAt']) {
      throw new Error(`Row not found: ${this.tableName}#${id}`);
    }
    const updated = { ...existing, ...patch };
    this.map.set(id, updated);
    this.store.flush(this.tableName);
    return updated as T;
  }

  async softDelete(id: string): Promise<void> {
    await this.tick();
    const existing = this.map.get(id);
    if (!existing) return;
    const updated = { ...existing, deletedAt: new Date().toISOString() };
    this.map.set(id, updated);
    this.store.flush(this.tableName);
  }

  /** Shallow equality match on all where keys (undefined values are ignored). */
  protected matches(row: Record<string, unknown>, where: Partial<T>): boolean {
    for (const [k, v] of Object.entries(where)) {
      if (v === undefined) continue;
      if (row[k] !== v) return false;
    }
    return true;
  }
}

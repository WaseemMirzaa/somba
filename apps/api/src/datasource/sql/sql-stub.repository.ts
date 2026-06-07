import type { IBaseRepository } from '../interfaces/base.repository.interface';

/**
 * SQL repository stub.
 * Every method throws NOT_IMPLEMENTED until Phase 10 delivers the real Knex implementations.
 * In live mode, DataSourceModule binds every REPO token to an instance of this class.
 */
export class SqlStubRepository<T> implements IBaseRepository<T> {
  constructor(private readonly table: string) {}

  private notImplemented(): never {
    throw new Error(`NOT_IMPLEMENTED: Sql repository for '${this.table}' (P10)`);
  }

  findById(_id: string): Promise<T | null> {
    return this.notImplemented();
  }

  findOne(_where: Partial<T>): Promise<T | null> {
    return this.notImplemented();
  }

  findMany(
    _where?: Partial<T>,
    _opts?: { page?: number; limit?: number; sort?: string },
  ): Promise<{ rows: T[]; total: number }> {
    return this.notImplemented();
  }

  create(_entity: Omit<T, 'id' | 'createdAt'> & { id?: string }): Promise<T> {
    return this.notImplemented();
  }

  update(_id: string, _patch: Partial<T>): Promise<T> {
    return this.notImplemented();
  }

  softDelete(_id: string): Promise<void> {
    return this.notImplemented();
  }
}

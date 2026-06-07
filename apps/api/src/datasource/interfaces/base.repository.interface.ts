export interface IBaseRepository<T> {
  findById(id: string): Promise<T | null>;
  findOne(where: Partial<T>): Promise<T | null>;
  findMany(
    where?: Partial<T>,
    opts?: { page?: number; limit?: number; sort?: string },
  ): Promise<{ rows: T[]; total: number }>;
  create(entity: Omit<T, 'id' | 'createdAt'> & { id?: string }): Promise<T>;
  update(id: string, patch: Partial<T>): Promise<T>;
  softDelete(id: string): Promise<void>;
}

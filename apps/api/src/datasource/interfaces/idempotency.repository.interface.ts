import type { IBaseRepository } from './base.repository.interface';

export interface IdempotencyRecord {
  id: string;
  keyValue: string;
  endpoint: string;
  responseSnapshot: unknown;
  statusCode: number;
  createdAt: string;
}

export interface IIdempotencyRepository extends IBaseRepository<IdempotencyRecord> {
  findByKey(key: string): Promise<IdempotencyRecord | null>;
  save(rec: Omit<IdempotencyRecord, 'id' | 'createdAt'>): Promise<void>;
}

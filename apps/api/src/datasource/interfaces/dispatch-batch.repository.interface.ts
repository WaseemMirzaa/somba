import type { IBaseRepository } from './base.repository.interface';

export interface DispatchBatch {
  id: string;
  warehouseId: string;
  zoneId: string | null;
  direction: string | null;
  riderId: string | null;
  status: string;
  createdAt: string;
  dispatchedAt: string | null;
}

export interface IDispatchBatchRepository extends IBaseRepository<DispatchBatch> {
  findByStatus(status: string): Promise<DispatchBatch[]>;
}

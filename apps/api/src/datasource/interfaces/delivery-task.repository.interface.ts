import type { IBaseRepository } from './base.repository.interface';

export interface DeliveryTask {
  id: string;
  type: 'pickup' | 'delivery';
  orderItemId: string | null;
  batchId: string | null;
  riderId: string | null;
  status: string;
  sequenceNo: number | null;
  proof: Record<string, unknown> | null;
  failReason: string | null;
  attempts: number;
  assignedAt: string | null;
  createdAt: string;
}

export interface IDeliveryTaskRepository extends IBaseRepository<DeliveryTask> {
  findByRiderId(riderId: string): Promise<DeliveryTask[]>;
  findByBatchId(batchId: string): Promise<DeliveryTask[]>;
  findByOrderItemId(orderItemId: string): Promise<DeliveryTask[]>;
}

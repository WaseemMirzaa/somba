import type { IBaseRepository } from './base.repository.interface';

export interface RiderEarning {
  id: string;
  riderId: string;
  taskId: string;
  amount: number;
  status: string;
  period: string;
  createdAt: string;
}

export interface IRiderEarningRepository extends IBaseRepository<RiderEarning> {
  findByRider(riderId: string): Promise<RiderEarning[]>;
}

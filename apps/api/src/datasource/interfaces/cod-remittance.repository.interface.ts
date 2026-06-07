import type { IBaseRepository } from './base.repository.interface';

export interface CodRemittance {
  id: string;
  riderId: string;
  warehouseId: string;
  shiftDate: string;
  amountExpected: number;
  amountReceived: number | null;
  variance: number | null;
  status: string;
  reconciledBy: string | null;
  reconciledAt: string | null;
  notes: string | null;
  createdAt: string;
}

export interface ICodRemittanceRepository extends IBaseRepository<CodRemittance> {
  findByRider(riderId: string): Promise<CodRemittance[]>;
  findByStatus(status: string): Promise<CodRemittance[]>;
}

import type { IBaseRepository } from './base.repository.interface';

export interface Commission {
  id: string;
  sellerId: string | null;       // null = platform default (Δ4)
  rate: number;                  // percent
  effectiveFrom: string;
  createdAt: string;
}

export interface ICommissionRepository extends IBaseRepository<Commission> {
  findBySeller(sellerId: string): Promise<Commission[]>;     // overrides
  findPlatformDefault(): Promise<Commission | null>;          // sellerId === null, latest effectiveFrom
}

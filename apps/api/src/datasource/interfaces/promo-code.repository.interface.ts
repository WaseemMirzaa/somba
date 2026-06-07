import type { IBaseRepository } from './base.repository.interface';

export interface PromoCode {
  id: string;
  code: string;
  labelFr: string | null;
  labelEn: string | null;
  type: string;
  value: number;
  minOrder: number | null;
  usageLimit: number | null;
  perUserLimit: number | null;
  usedCount: number;
  scope: string;
  scopeRef: string | null;
  startAt: string | null;
  endAt: string | null;
  active: boolean;
  createdAt: string;
}

export interface IPromoCodeRepository extends IBaseRepository<PromoCode> {
  findByCode(code: string): Promise<PromoCode | null>;
}

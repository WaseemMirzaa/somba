import type { IBaseRepository } from './base.repository.interface';

export interface Banner {
  id: string;
  image: string;
  titleFr: string | null;
  titleEn: string | null;
  linkTarget: string | null;
  position: number;
  startAt: string | null;
  endAt: string | null;
  active: boolean;
  createdAt: string;
}

export type IBannerRepository = IBaseRepository<Banner>;

import type { IBaseRepository } from './base.repository.interface';

export interface Category {
  id: string;
  parentId: string | null;
  nameFr: string;
  nameEn: string;
  slug: string;
  icon: string | null;
  displayOrder: number;
  active: boolean;
  createdAt: string;
}

export type ICategoryRepository = IBaseRepository<Category>;

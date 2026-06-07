import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Category, ICategoryRepository } from '../interfaces/category.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockCategoryRepository extends MockBaseRepository<Category> implements ICategoryRepository {
  constructor(store: MockStore) {
    super(store, 'categories', ID_PREFIX.category);
  }
}

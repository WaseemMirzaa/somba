import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Banner, IBannerRepository } from '../interfaces/banner.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockBannerRepository extends MockBaseRepository<Banner> implements IBannerRepository {
  constructor(store: MockStore) {
    super(store, 'banners', ID_PREFIX.banner);
  }
}

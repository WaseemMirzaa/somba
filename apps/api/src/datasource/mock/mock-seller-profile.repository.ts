import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type {
  SellerProfile,
  ISellerProfileRepository,
} from '../interfaces/seller-profile.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockSellerProfileRepository
  extends MockBaseRepository<SellerProfile>
  implements ISellerProfileRepository
{
  constructor(store: MockStore) {
    super(store, 'seller_profiles', ID_PREFIX.sellerProfile);
  }
}

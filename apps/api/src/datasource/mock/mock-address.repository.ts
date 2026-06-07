import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type {
  Address,
  IAddressRepository,
} from '../interfaces/address.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockAddressRepository
  extends MockBaseRepository<Address>
  implements IAddressRepository
{
  constructor(store: MockStore) {
    super(store, 'addresses', ID_PREFIX.address);
  }
}

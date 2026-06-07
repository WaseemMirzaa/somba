import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { User, IUserRepository } from '../interfaces/user.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockUserRepository extends MockBaseRepository<User> implements IUserRepository {
  constructor(store: MockStore) {
    super(store, 'users', ID_PREFIX.user);
  }

  async findByIdentifier(identifier: string): Promise<User | null> {
    await this.tick();
    for (const row of this.map.values()) {
      if (row['deletedAt']) continue;
      if (row['email'] === identifier || row['phone'] === identifier) {
        return row as unknown as User;
      }
    }
    return null;
  }
}

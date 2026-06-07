import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type {
  SubAdminPerm,
  ISubAdminPermRepository,
} from '../interfaces/sub-admin-perm.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockSubAdminPermRepository
  extends MockBaseRepository<SubAdminPerm>
  implements ISubAdminPermRepository
{
  constructor(store: MockStore) {
    super(store, 'sub_admin_permissions', ID_PREFIX.subAdminPerm);
  }

  async findCapabilities(userId: string): Promise<string[]> {
    await this.tick();
    const caps: string[] = [];
    for (const row of this.map.values()) {
      if (row['userId'] === userId) {
        caps.push(String(row['capability']));
      }
    }
    return caps;
  }
}

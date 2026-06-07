import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Notification, INotificationRepository } from '../interfaces/notification.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockNotificationRepository extends MockBaseRepository<Notification> implements INotificationRepository {
  constructor(store: MockStore) {
    super(store, 'notifications', ID_PREFIX.notification);
  }

  async findByUser(userId: string): Promise<Notification[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['userId'] === userId,
    ) as unknown as Notification[];
  }
}

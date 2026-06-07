import type { IBaseRepository } from './base.repository.interface';

export interface Notification {
  id: string;
  userId: string;
  type: string;
  payload: Record<string, unknown> | null;
  channel: string;
  language: string;
  readAt: string | null;
  createdAt: string;
}

export interface INotificationRepository extends IBaseRepository<Notification> {
  findByUser(userId: string): Promise<Notification[]>;
}

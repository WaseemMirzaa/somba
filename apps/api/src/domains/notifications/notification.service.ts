import { Injectable, Inject, Logger } from '@nestjs/common';
import { REPO, INTEGRATION } from '../../config/constants';
import type { INotificationRepository } from '../../datasource/interfaces/notification.repository.interface';
import type { IPushProvider } from '../../integration/interfaces/push.interface';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    @Inject(REPO.NOTIFICATION) private readonly notificationRepo: INotificationRepository,
    @Inject(INTEGRATION.PUSH) private readonly pushAdapter: IPushProvider,
  ) {}

  /**
   * Create an in-app notification row and optionally fire the mock push adapter
   * (fire-and-forget for push channel).
   */
  async notify(
    userId: string,
    type: string,
    payload: Record<string, unknown>,
    channel: 'in_app' | 'push' | 'email' | 'sms',
    language: 'fr' | 'en' = 'fr',
  ): Promise<void> {
    await this.notificationRepo.create({
      userId,
      type,
      payload,
      channel: 'in_app',
      language,
      readAt: null,
    } as never);

    if (channel === 'push') {
      // Fire-and-forget — push failure must not affect the caller
      this.pushAdapter
        .send(userId, type, JSON.stringify(payload), payload)
        .catch((err: unknown) =>
          this.logger.error('[NotificationService] push send failed', err),
        );
    }
  }

  /**
   * Notify multiple users at once.
   */
  async notifyMany(
    userIds: string[],
    type: string,
    payload: Record<string, unknown>,
    channel: 'in_app' | 'push' | 'email' | 'sms',
    language: 'fr' | 'en' = 'fr',
  ): Promise<void> {
    await Promise.all(
      userIds.map((uid) => this.notify(uid, type, payload, channel, language)),
    );
  }
}

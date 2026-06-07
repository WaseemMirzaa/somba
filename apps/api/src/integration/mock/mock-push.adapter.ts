import { Logger } from '@nestjs/common';
import { nanoid } from 'nanoid';
import type { IPushProvider } from '../interfaces/push.interface';

export class MockPushAdapter implements IPushProvider {
  private readonly logger = new Logger(MockPushAdapter.name);

  async send(
    token: string,
    title: string,
    body: string,
    data?: object,
  ): Promise<{ id: string }> {
    const id = `mock_${nanoid()}`;
    this.logger.log(
      `[MOCK_PUSH] → token=${token.slice(0, 12)}… title="${title}" body="${body}" data=${JSON.stringify(data ?? {})} (id=${id})`,
    );
    return { id };
  }
}

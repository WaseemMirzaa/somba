import { Logger } from '@nestjs/common';
import { nanoid } from 'nanoid';
import type { ISmsProvider } from '../interfaces/sms.interface';

export class MockSmsAdapter implements ISmsProvider {
  private readonly logger = new Logger(MockSmsAdapter.name);

  async send(to: string, body: string): Promise<{ id: string }> {
    const id = `mock_${nanoid()}`;
    this.logger.log(`[MOCK_SMS] → ${to}: ${body} (id=${id})`);
    return { id };
  }
}

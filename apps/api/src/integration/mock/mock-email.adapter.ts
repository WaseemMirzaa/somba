import { Logger } from '@nestjs/common';
import { nanoid } from 'nanoid';
import type { IEmailProvider } from '../interfaces/email.interface';

export class MockEmailAdapter implements IEmailProvider {
  private readonly logger = new Logger(MockEmailAdapter.name);

  async send(to: string, subject: string, html: string): Promise<{ id: string }> {
    const id = `mock_${nanoid()}`;
    this.logger.log(
      `[MOCK_EMAIL] → ${to} | Subject: ${subject} | ${html.slice(0, 80)} (id=${id})`,
    );
    return { id };
  }
}

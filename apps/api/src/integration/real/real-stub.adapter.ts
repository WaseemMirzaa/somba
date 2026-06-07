import type { ISmsProvider } from '../interfaces/sms.interface';
import type { IEmailProvider } from '../interfaces/email.interface';
import type { IPushProvider } from '../interfaces/push.interface';

/**
 * Real integration stub.
 * Every method throws NOT_IMPLEMENTED until Phase 11 delivers the real adapters.
 */
export class RealStubAdapter implements ISmsProvider, IEmailProvider, IPushProvider {
  private notImplemented(): never {
    throw new Error('NOT_IMPLEMENTED: Real integration adapter (P11)');
  }

  send(..._args: unknown[]): never {
    return this.notImplemented();
  }
}

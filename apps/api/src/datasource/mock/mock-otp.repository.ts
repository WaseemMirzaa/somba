import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Otp, IOtpRepository } from '../interfaces/otp.repository.interface';
import type { OtpPurpose } from '@somba/contracts';
import { ID_PREFIX } from '@somba/contracts';

export class MockOtpRepository extends MockBaseRepository<Otp> implements IOtpRepository {
  constructor(store: MockStore) {
    super(store, 'otp_codes', ID_PREFIX.otp);
  }

  async findActive(identifier: string, purpose: OtpPurpose): Promise<Otp | null> {
    await this.tick();
    const now = new Date().toISOString();
    let latest: (Otp & Record<string, unknown>) | null = null;

    for (const row of this.map.values()) {
      const otp = row as unknown as Otp & Record<string, unknown>;
      if (otp.identifier !== identifier) continue;
      if (otp.purpose !== purpose) continue;
      if (otp.consumedAt) continue;
      if (otp.expiresAt <= now) continue;
      // Pick the most recent one
      if (!latest || otp.createdAt > latest.createdAt) {
        latest = otp;
      }
    }

    return latest;
  }
}

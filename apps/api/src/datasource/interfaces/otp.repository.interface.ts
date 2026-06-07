import type { OtpPurpose } from '@somba/contracts';
import type { IBaseRepository } from './base.repository.interface';

export interface Otp {
  id: string;
  userId: string | null;
  identifier: string;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  expiresAt: string;
  consumedAt: string | null;
  createdAt: string;
}

export interface IOtpRepository extends IBaseRepository<Otp> {
  /** Returns the latest active (non-consumed, non-expired) OTP for this identifier + purpose. */
  findActive(identifier: string, purpose: OtpPurpose): Promise<Otp | null>;
}

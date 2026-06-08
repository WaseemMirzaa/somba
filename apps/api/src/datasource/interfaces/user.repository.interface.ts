import type { Role, UserStatus, Locale } from '@somba/contracts';
import type { IBaseRepository } from './base.repository.interface';

export interface User {
  id: string;
  role: Role;
  name: string;
  email: string | null;
  phone: string | null;
  passwordHash: string;
  status: UserStatus;
  language: Locale;
  emailVerified: boolean;
  phoneVerified: boolean;
  suspensionReason: string | null;
  mustSetPassword: boolean;
  createdAt: string;
  deletedAt: string | null;
  recoverUntil: string | null;
}

export interface IUserRepository extends IBaseRepository<User> {
  /** Finds a user by email OR phone (identifier may be either). */
  findByIdentifier(identifier: string): Promise<User | null>;
}

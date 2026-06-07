import type { Role, UserStatus, Locale } from '../enums';

// Never expose password_hash
export interface PublicUser {
  id: string;
  role: Role;
  name: string;
  email: string | null;
  phone: string | null;
  status: UserStatus;
  language: Locale;
  emailVerified: boolean;
  phoneVerified: boolean;
  mustSetPassword: boolean;
  createdAt: string;
}

import type { IBaseRepository } from './base.repository.interface';

export interface RefreshToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface IRefreshTokenRepository extends IBaseRepository<RefreshToken> {
  findByHash(hash: string): Promise<RefreshToken | null>;
  revokeAllForUser(userId: string): Promise<void>;
}

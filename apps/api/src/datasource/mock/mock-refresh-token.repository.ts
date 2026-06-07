import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type {
  RefreshToken,
  IRefreshTokenRepository,
} from '../interfaces/refresh-token.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockRefreshTokenRepository
  extends MockBaseRepository<RefreshToken>
  implements IRefreshTokenRepository
{
  constructor(store: MockStore) {
    super(store, 'refresh_tokens', ID_PREFIX.refreshToken);
  }

  async findByHash(hash: string): Promise<RefreshToken | null> {
    await this.tick();
    for (const row of this.map.values()) {
      if (row['tokenHash'] === hash) return row as unknown as RefreshToken;
    }
    return null;
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.tick();
    const now = new Date().toISOString();
    for (const [id, row] of this.map.entries()) {
      if (row['userId'] === userId && !row['revokedAt']) {
        this.map.set(id, { ...row, revokedAt: now });
      }
    }
    this.store.flush(this.tableName);
  }
}

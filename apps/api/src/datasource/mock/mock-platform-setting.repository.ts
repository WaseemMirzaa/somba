import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type {
  PlatformSetting,
  IPlatformSettingRepository,
} from '../interfaces/platform-setting.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockPlatformSettingRepository
  extends MockBaseRepository<PlatformSetting>
  implements IPlatformSettingRepository
{
  constructor(store: MockStore) {
    super(store, 'platform_settings', ID_PREFIX.platformSetting);
  }

  async getByKey(key: string): Promise<{ value: unknown } | null> {
    await this.tick();
    for (const row of this.map.values()) {
      if (row['settingKey'] === key) {
        return { value: row['value'] };
      }
    }
    return null;
  }
}

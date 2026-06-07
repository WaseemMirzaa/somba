import type { IBaseRepository } from './base.repository.interface';

export interface PlatformSetting {
  id: string;
  settingKey: string;
  value: Record<string, unknown>;
  updatedBy: string;
  updatedAt: string;
}

export interface IPlatformSettingRepository extends IBaseRepository<PlatformSetting> {
  getByKey(key: string): Promise<{ value: unknown } | null>;
}

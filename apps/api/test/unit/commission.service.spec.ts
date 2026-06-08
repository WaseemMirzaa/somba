import { CommissionService } from '../../src/domains/finance/commission.service';
import type { ICommissionRepository } from '../../src/datasource/interfaces/commission.repository.interface';
import type { IPlatformSettingRepository } from '../../src/datasource/interfaces/platform-setting.repository.interface';

describe('CommissionService', () => {
  const commissionRepo = {
    findBySeller: jest.fn(),
    findPlatformDefault: jest.fn(),
  } as unknown as ICommissionRepository;

  const settingsRepo = {
    getByKey: jest.fn(),
  } as unknown as IPlatformSettingRepository;

  const svc = new CommissionService(commissionRepo, settingsRepo);

  beforeEach(() => jest.clearAllMocks());

  it('T-comm-1: per-seller override wins', async () => {
    (commissionRepo.findBySeller as jest.Mock).mockResolvedValue([
      { rate: 8, effectiveFrom: '2026-01-01' },
      { rate: 12, effectiveFrom: '2026-06-01' },
    ]);
    await expect(svc.rateFor('usr_seller1')).resolves.toBe(12);
  });

  it('T-comm-2: platform default when no override', async () => {
    (commissionRepo.findBySeller as jest.Mock).mockResolvedValue([]);
    (commissionRepo.findPlatformDefault as jest.Mock).mockResolvedValue({ rate: 9 });
    await expect(svc.rateFor('usr_seller1')).resolves.toBe(9);
  });

  it('T-comm-3: settings fallback when no rows', async () => {
    (commissionRepo.findBySeller as jest.Mock).mockResolvedValue([]);
    (commissionRepo.findPlatformDefault as jest.Mock).mockResolvedValue(null);
    (settingsRepo.getByKey as jest.Mock).mockResolvedValue({ value: { rate: 11 } });
    await expect(svc.rateFor('usr_seller1')).resolves.toBe(11);
  });
});

import { SellerEarningService } from '../../src/domains/finance/seller-earning.service';
import { CommissionService } from '../../src/domains/finance/commission.service';
import type { ISellerEarningRepository } from '../../src/datasource/interfaces/seller-earning.repository.interface';
import type { IPlatformSettingRepository } from '../../src/datasource/interfaces/platform-setting.repository.interface';

describe('SellerEarningService', () => {
  const earningRepo = {
    create: jest.fn(),
    findByStatus: jest.fn(),
    update: jest.fn(),
  } as unknown as ISellerEarningRepository;

  const settingsRepo = {
    getByKey: jest.fn().mockImplementation((key: string) => {
      if (key === 'payout_schedule') return { value: { clearance_hours: 48 } };
      if (key === 'cod_clearance_days') return { value: { days: 15 } };
      return null;
    }),
  } as unknown as IPlatformSettingRepository;

  const commission = { rateFor: jest.fn().mockResolvedValue(10) } as unknown as CommissionService;
  const svc = new SellerEarningService(earningRepo, settingsRepo, commission);

  beforeEach(() => jest.clearAllMocks());

  it('T-se-1: non-COD accrual codGated=false', async () => {
    (earningRepo.create as jest.Mock).mockImplementation((e) => Promise.resolve({ id: 'se_1', ...e }));
    const row = await svc.accrueOnDelivery(
      {
        id: 'oi_1',
        sellerId: 'usr_seller1',
        qty: 2,
        unitPrice: 10,
      } as never,
      { provider: 'stripe' } as never,
    );
    expect(row.codGated).toBe(false);
    expect(row.commission).toBe(2);
    expect(row.net).toBe(18);
  });

  it('T-se-2: COD accrual codGated=true', async () => {
    (earningRepo.create as jest.Mock).mockImplementation((e) => Promise.resolve({ id: 'se_2', ...e }));
    const row = await svc.accrueOnDelivery(
      { id: 'oi_2', sellerId: 'usr_seller1', qty: 1, unitPrice: 20 } as never,
      { provider: 'cod' } as never,
    );
    expect(row.codGated).toBe(true);
  });

  it('T-se-3: sweep clears old non-COD pending', async () => {
    const old = new Date(Date.now() - 50 * 3600 * 1000).toISOString();
    (earningRepo.findByStatus as jest.Mock).mockResolvedValue([
      { id: 'se_old', status: 'pending', codGated: false, codOrigin: false, createdAt: old },
    ]);
    (earningRepo.update as jest.Mock).mockResolvedValue({});
    const result = await svc.sweepClearances(new Date());
    expect(result.swept).toBe(1);
  });

  it('T-se-4: sweep skips codGated rows', async () => {
    const old = new Date(Date.now() - 20 * 24 * 3600 * 1000).toISOString();
    (earningRepo.findByStatus as jest.Mock).mockResolvedValue([
      { id: 'se_cod', status: 'pending', codGated: true, codOrigin: true, createdAt: old },
    ]);
    const result = await svc.sweepClearances(new Date());
    expect(result.swept).toBe(0);
  });
});

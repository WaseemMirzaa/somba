import { PayoutService } from '../../src/domains/finance/payout.service';
import type { IPayoutRepository } from '../../src/datasource/interfaces/payout.repository.interface';
import type { ISellerEarningRepository } from '../../src/datasource/interfaces/seller-earning.repository.interface';
import type { ISellerProfileRepository } from '../../src/datasource/interfaces/seller-profile.repository.interface';
import type { IPlatformSettingRepository } from '../../src/datasource/interfaces/platform-setting.repository.interface';
import { SellerEarningService } from '../../src/domains/finance/seller-earning.service';
import { NotificationService } from '../../src/domains/notifications/notification.service';
import { AppError } from '../../src/utils/errors';

describe('PayoutService', () => {
  const payoutRepo = {
    create: jest.fn(),
    findById: jest.fn(),
    update: jest.fn(),
    findByPayoutId: jest.fn(),
  } as unknown as IPayoutRepository;

  const earningRepo = {
    findClearableForPayout: jest.fn(),
    update: jest.fn(),
    findByPayoutId: jest.fn(),
  } as unknown as ISellerEarningRepository;

  const sellerProfileRepo = {
    findOne: jest.fn().mockResolvedValue({ payoutDetails: 'bank' }),
  } as unknown as ISellerProfileRepository;

  const settingsRepo = {
    getByKey: jest.fn().mockResolvedValue({ value: { min_payout_usd: 10 } }),
  } as unknown as IPlatformSettingRepository;

  const sellerEarnings = {
    balanceForSeller: jest.fn().mockResolvedValue({ available: 0, pending: 0, cleared: 0 }),
  } as unknown as SellerEarningService;

  const notifications = { notify: jest.fn() } as unknown as NotificationService;

  const svc = new PayoutService(
    payoutRepo,
    earningRepo,
    sellerProfileRepo,
    settingsRepo,
    sellerEarnings,
    notifications,
  );

  beforeEach(() => jest.clearAllMocks());

  it('T-pay-1: below minimum throws', async () => {
    (earningRepo.findClearableForPayout as jest.Mock).mockResolvedValue([{ net: 5 }]);
    await expect(svc.requestPayout('usr_seller1')).rejects.toMatchObject({
      code: 'PAYOUT.BELOW_MINIMUM',
    });
  });

  it('T-pay-2: empty pool throws below minimum', async () => {
    (earningRepo.findClearableForPayout as jest.Mock).mockResolvedValue([]);
    await expect(svc.requestPayout('usr_seller1')).rejects.toMatchObject({
      code: 'PAYOUT.BELOW_MINIMUM',
    });
  });

  it('T-pay-3: happy request assigns payoutId', async () => {
    (earningRepo.findClearableForPayout as jest.Mock).mockResolvedValue([
      { id: 'se_1', net: 18.4 },
    ]);
    (payoutRepo.create as jest.Mock).mockResolvedValue({
      id: 'po_1',
      sellerId: 'usr_seller1',
      amount: 18.4,
      fee: 0,
      status: 'requested',
      method: 'bank',
      rejectReason: null,
      requestedAt: '2026-06-01',
      approvedBy: null,
      paidAt: null,
    });
    const dto = await svc.requestPayout('usr_seller1');
    expect(dto.status).toBe('requested');
    expect(earningRepo.update).toHaveBeenCalledWith('se_1', { payoutId: 'po_1' });
  });

  it('T-pay-4: approve illegal state', async () => {
    (payoutRepo.findById as jest.Mock).mockResolvedValue({ id: 'po_1', status: 'paid', sellerId: 's' });
    await expect(svc.approve('admin', 'po_1')).rejects.toBeInstanceOf(AppError);
  });

  it('T-pay-6: reject releases payoutId', async () => {
    (payoutRepo.findById as jest.Mock).mockResolvedValue({
      id: 'po_2',
      status: 'requested',
      sellerId: 'usr_seller1',
    });
    (payoutRepo.update as jest.Mock).mockResolvedValue({
      id: 'po_2',
      status: 'rejected',
      sellerId: 'usr_seller1',
      amount: 10,
      fee: 0,
      method: null,
      rejectReason: 'no',
      requestedAt: '2026-06-01',
      approvedBy: null,
      paidAt: null,
    });
    (earningRepo.findByPayoutId as jest.Mock).mockResolvedValue([{ id: 'se_2' }]);
    await svc.reject('po_2', { reason: 'no' });
    expect(earningRepo.update).toHaveBeenCalledWith('se_2', { payoutId: null });
  });
});

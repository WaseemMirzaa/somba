import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@somba/ui-web';
import { Card } from '../../components/Card';
import {
  useSellerQueue,
  useApproveSeller,
  useRejectSeller,
  type SellerProfileDto,
} from '../../api/hooks/admin';
import { formatDate } from '../../lib/format';
import type { ApprovalStatus } from '@somba/contracts';

export function SellerApprovalScreen() {
  const { t } = useTranslation(['admin', 'common']);
  const [statusFilter, setStatusFilter] = useState<ApprovalStatus>('pending');
  const { data, isLoading } = useSellerQueue(statusFilter);
  const approveMut = useApproveSeller();
  const rejectMut = useRejectSeller();

  const handleApprove = (id: string) => {
    approveMut.mutate(id);
  };

  const handleReject = (id: string) => {
    const reason = prompt(t('admin:reject_reason'));
    if (reason) {
      rejectMut.mutate({ id, reason });
    }
  };

  const statusBadge = (status: ApprovalStatus) => {
    const map: Record<ApprovalStatus, string> = {
      pending: 'bg-yellow-100 text-yellow-800',
      approved: 'bg-green-100 text-green-800',
      rejected: 'bg-red-100 text-red-800',
    };
    return map[status] ?? 'bg-gray-100 text-gray-800';
  };

  if (isLoading) {
    return <div className="text-text-secondary">{t('common:loading')}</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-text">{t('admin:seller_approval')}</h1>
        <div className="flex gap-2">
          {(['pending', 'approved', 'rejected'] as ApprovalStatus[]).map((s) => (
            <Button
              key={s}
              variant={statusFilter === s ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setStatusFilter(s)}
            >
              {t(`admin:${s}`)}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {data?.rows.map((seller: SellerProfileDto) => (
          <Card key={seller.id}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-text">{seller.businessName}</span>
                  <span className={`rounded px-2 py-0.5 text-xs ${statusBadge(seller.approvalStatus)}`}>
                    {t(`admin:${seller.approvalStatus}`)}
                  </span>
                </div>
                <p className="text-sm text-text-secondary">
                  {t('admin:owner')}: {seller.ownerName}
                </p>
                <p className="text-sm text-text-secondary">
                  {t('admin:city')}: {seller.city} &middot; {seller.contactPhone}
                </p>
                <p className="text-sm text-text-secondary">
                  {t('admin:address')}: {seller.address}
                </p>
                {seller.rejectionReason && (
                  <p className="text-sm text-red-600">
                    {t('admin:reject_reason')}: {seller.rejectionReason}
                  </p>
                )}
                <p className="text-xs text-text-secondary">
                  {t('admin:registered_at')}: {formatDate(seller.createdAt)}
                </p>
              </div>
              {seller.approvalStatus === 'pending' && (
                <div className="flex shrink-0 gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleApprove(seller.id)}
                    loading={approveMut.isPending}
                  >
                    {t('admin:approve')}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleReject(seller.id)}
                    loading={rejectMut.isPending}
                  >
                    {t('admin:reject')}
                  </Button>
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>

      {data?.rows.length === 0 && (
        <div className="text-center text-text-secondary">{t('admin:no_sellers')}</div>
      )}
    </div>
  );
}

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useSellerStorefront } from '../api/hooks/seller';

export function OnboardingBanner() {
  const { t } = useTranslation(['seller']);
  const { data: storefront } = useSellerStorefront();

  if (!storefront) return null;
  if (storefront.approvalStatus !== 'pending' && storefront.approvalStatus !== 'rejected') {
    return null;
  }

  const isPending = storefront.approvalStatus === 'pending';

  return (
    <div
      className={[
        'rounded-lg border p-4',
        isPending
          ? 'border-warning/30 bg-warning/5'
          : 'border-error/30 bg-error/5',
      ].join(' ')}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className={['text-sm font-semibold', isPending ? 'text-warning' : 'text-error'].join(' ')}>
            {isPending ? t('seller:onboarding_pending_title') : t('seller:onboarding_rejected_title')}
          </p>
          <p className="text-sm text-text-secondary">
            {isPending ? t('seller:onboarding_pending_body') : t('seller:onboarding_rejected_body')}
          </p>
        </div>
        <Link
          to="/storefront"
          className="shrink-0 rounded-lg border border-border bg-bg-surface px-3 py-1.5 text-sm font-medium text-text hover:bg-bg-hover"
        >
          {t('seller:onboarding_resubmit')}
        </Link>
      </div>
    </div>
  );
}

import { useTranslation } from 'react-i18next';
import { useSellerAnalytics } from '../../api/hooks/seller';
import { useState } from 'react';
import { OnboardingBanner } from '../../components/OnboardingBanner';

export function DashboardScreen() {
  const { t } = useTranslation(['common', 'seller']);
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('month');
  const { data: analytics, isLoading, error } = useSellerAnalytics(period);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-text-secondary">{t('common:loading')}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-error bg-error/5 p-4">
        <p className="text-sm text-error">{t('common:error_loading')}</p>
      </div>
    );
  }

  if (!analytics) return null;

  const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`;

  return (
    <div className="space-y-6">
      <OnboardingBanner />
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-text">{t('seller:dashboard')}</h1>
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value as 'day' | 'week' | 'month')}
          className="rounded-lg border border-border bg-bg-surface px-3 py-2 text-sm text-text"
        >
          <option value="day">{t('seller:period_day')}</option>
          <option value="week">{t('seller:period_week')}</option>
          <option value="month">{t('seller:period_month')}</option>
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-lg border border-border bg-bg-surface p-4">
          <p className="text-sm text-text-secondary">{t('seller:gross_sales')}</p>
          <p className="mt-2 text-2xl font-semibold text-text">
            {formatCurrency(analytics.grossSales)}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-bg-surface p-4">
          <p className="text-sm text-text-secondary">{t('seller:net_earned')}</p>
          <p className="mt-2 text-2xl font-semibold text-text">
            {formatCurrency(analytics.netEarned)}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-bg-surface p-4">
          <p className="text-sm text-text-secondary">{t('seller:items_sold')}</p>
          <p className="mt-2 text-2xl font-semibold text-text">{analytics.itemsSold}</p>
        </div>

        <div className="rounded-lg border border-border bg-bg-surface p-4">
          <p className="text-sm text-text-secondary">{t('seller:commission_paid')}</p>
          <p className="mt-2 text-2xl font-semibold text-text">
            {formatCurrency(analytics.commissionPaid)}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-bg-surface p-4">
          <p className="text-sm text-text-secondary">{t('seller:pending_clearance')}</p>
          <p className="mt-2 text-2xl font-semibold text-text">
            {formatCurrency(analytics.pendingClearance)}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-bg-surface p-4">
          <p className="text-sm text-text-secondary">{t('seller:available_payout')}</p>
          <p className="mt-2 text-2xl font-semibold text-text">
            {formatCurrency(analytics.availableForPayout)}
          </p>
        </div>
      </div>
    </div>
  );
}

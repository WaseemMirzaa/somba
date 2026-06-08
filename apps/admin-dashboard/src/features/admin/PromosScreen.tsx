import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@somba/ui-web';
import { Card } from '../../components/Card';
import {
  usePromos,
  useTogglePromo,
  useDeletePromo,
  useAdminCategories,
  useDeleteCategory,
  useAdminBanners,
  useToggleBanner,
  useDeleteBanner,
  type PromoCodeDto,
  type BannerDto,
} from '../../api/hooks/admin';
import type { CategoryDto } from '@somba/contracts';
import { formatDate } from '../../lib/format';

type Tab = 'promos' | 'categories' | 'banners';

// ── Promos tab ───────────────────────────────────────────────────────────────

function PromosTab() {
  const { t } = useTranslation(['admin', 'common']);
  const { data, isLoading } = usePromos();
  const toggleMut = useTogglePromo();
  const deleteMut = useDeletePromo();

  if (isLoading) return <div className="text-text-secondary">{t('common:loading')}</div>;

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {data?.rows.map((promo: PromoCodeDto) => (
          <Card key={promo.id}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-text">{promo.code}</span>
                  <span
                    className={`rounded px-2 py-0.5 text-xs ${promo.active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}
                  >
                    {promo.active ? t('admin:active') : t('admin:inactive')}
                  </span>
                  <span className="rounded bg-bg-subtle px-2 py-0.5 text-xs text-text-secondary">
                    {promo.type === 'percent' ? `${promo.value}%` : `$${promo.value}`}
                  </span>
                </div>
                <p className="text-sm text-text-secondary">{promo.labelFr}</p>
                <p className="text-xs text-text-secondary">
                  {t('admin:usage')}: {promo.usedCount}
                  {promo.usageLimit != null ? ` / ${promo.usageLimit}` : ''}
                  {promo.minOrder != null ? ` · ${t('admin:min_order')}: $${promo.minOrder}` : ''}
                </p>
                {(promo.startAt || promo.endAt) && (
                  <p className="text-xs text-text-secondary">
                    {promo.startAt ? formatDate(promo.startAt) : '—'}{' '}
                    →{' '}
                    {promo.endAt ? formatDate(promo.endAt) : '—'}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => toggleMut.mutate({ id: promo.id, active: !promo.active })}
                  loading={toggleMut.isPending}
                >
                  {promo.active ? t('admin:deactivate') : t('admin:activate')}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    if (window.confirm(t('admin:confirm_delete'))) {
                      deleteMut.mutate(promo.id);
                    }
                  }}
                  loading={deleteMut.isPending}
                >
                  {t('admin:delete')}
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
      {data?.rows.length === 0 && (
        <div className="text-center text-text-secondary">{t('admin:no_promos')}</div>
      )}
    </div>
  );
}

// ── Categories tab ───────────────────────────────────────────────────────────

function CategoriesTab() {
  const { t } = useTranslation(['admin', 'common']);
  const { data, isLoading } = useAdminCategories();
  const deleteMut = useDeleteCategory();

  if (isLoading) return <div className="text-text-secondary">{t('common:loading')}</div>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(data ?? []).map((cat: CategoryDto) => (
          <Card key={cat.id}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2">
                  {cat.icon && <span>{cat.icon}</span>}
                  <span className="font-semibold text-text">{cat.name}</span>
                </div>
                <p className="font-mono text-xs text-text-secondary">{cat.slug}</p>
                {cat.parentId && (
                  <p className="text-xs text-text-secondary">
                    {t('admin:parent')}: {cat.parentId}
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (window.confirm(t('admin:confirm_delete'))) {
                    deleteMut.mutate(cat.id);
                  }
                }}
                loading={deleteMut.isPending}
              >
                {t('admin:delete')}
              </Button>
            </div>
          </Card>
        ))}
      </div>
      {(data ?? []).length === 0 && (
        <div className="text-center text-text-secondary">{t('admin:no_categories')}</div>
      )}
    </div>
  );
}

// ── Banners tab ──────────────────────────────────────────────────────────────

function BannersTab() {
  const { t } = useTranslation(['admin', 'common']);
  const { data, isLoading } = useAdminBanners();
  const toggleMut = useToggleBanner();
  const deleteMut = useDeleteBanner();

  if (isLoading) return <div className="text-text-secondary">{t('common:loading')}</div>;

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {(data ?? []).map((banner: BannerDto) => (
          <Card key={banner.id}>
            <div className="flex items-start gap-4">
              {banner.image && (
                <img
                  src={banner.image}
                  alt={banner.titleFr ?? ''}
                  className="h-16 w-28 shrink-0 rounded object-cover"
                />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-text">
                    {banner.titleFr ?? banner.titleEn ?? t('admin:no_title')}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-xs ${banner.active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}
                  >
                    {banner.active ? t('admin:active') : t('admin:inactive')}
                  </span>
                  <span className="rounded bg-bg-subtle px-2 py-0.5 text-xs text-text-secondary">
                    #{banner.position}
                  </span>
                </div>
                {banner.linkTarget && (
                  <p className="font-mono text-xs text-text-secondary">{banner.linkTarget}</p>
                )}
                {(banner.startAt || banner.endAt) && (
                  <p className="text-xs text-text-secondary">
                    {banner.startAt ? formatDate(banner.startAt) : '—'}{' '}
                    →{' '}
                    {banner.endAt ? formatDate(banner.endAt) : '—'}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-col gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => toggleMut.mutate({ id: banner.id, active: !banner.active })}
                  loading={toggleMut.isPending}
                >
                  {banner.active ? t('admin:deactivate') : t('admin:activate')}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    if (window.confirm(t('admin:confirm_delete'))) {
                      deleteMut.mutate(banner.id);
                    }
                  }}
                  loading={deleteMut.isPending}
                >
                  {t('admin:delete')}
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
      {(data ?? []).length === 0 && (
        <div className="text-center text-text-secondary">{t('admin:no_banners')}</div>
      )}
    </div>
  );
}

// ── Main screen ──────────────────────────────────────────────────────────────

export function PromosScreen() {
  const { t } = useTranslation(['admin']);
  const [tab, setTab] = useState<Tab>('promos');

  const tabs: { id: Tab; label: string }[] = [
    { id: 'promos', label: t('admin:promo_codes') },
    { id: 'categories', label: t('admin:categories') },
    { id: 'banners', label: t('admin:banners') },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text">{t('admin:promos_management')}</h1>

      <div className="flex gap-2 border-b border-border">
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 pb-3 pt-1 text-sm font-medium transition-colors ${
              tab === id
                ? 'border-b-2 border-brand text-brand'
                : 'text-text-secondary hover:text-text'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'promos' && <PromosTab />}
      {tab === 'categories' && <CategoriesTab />}
      {tab === 'banners' && <BannersTab />}
    </div>
  );
}

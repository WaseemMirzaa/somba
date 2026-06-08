import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@somba/ui-web';
import { Card } from '../../components/Card';
import {
  usePromos,
  useTogglePromo,
  useDeletePromo,
  useCreatePromo,
  useAdminCategories,
  useDeleteCategory,
  useCreateCategory,
  useAdminBanners,
  useToggleBanner,
  useDeleteBanner,
  useCreateBanner,
  type PromoCodeDto,
  type BannerDto,
} from '../../api/hooks/admin';
import type { CategoryDto } from '@somba/contracts';
import { formatDate } from '../../lib/format';

type Tab = 'promos' | 'categories' | 'banners';

// ── Create Promo Modal ────────────────────────────────────────────────────────

function CreatePromoModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const createMut = useCreatePromo();

  const [code, setCode] = useState('');
  const [labelEn, setLabelEn] = useState('');
  const [labelFr, setLabelFr] = useState('');
  const [type, setType] = useState<'percent' | 'fixed'>('percent');
  const [value, setValue] = useState('');
  const [minOrder, setMinOrder] = useState('');
  const [usageLimit, setUsageLimit] = useState('');
  const [perUserLimit, setPerUserLimit] = useState('');
  const [scope, setScope] = useState('all');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMut.mutate(
      {
        code,
        labelEn,
        labelFr,
        type,
        value: Number(value),
        minOrder: minOrder ? Number(minOrder) : null,
        usageLimit: usageLimit ? Number(usageLimit) : null,
        perUserLimit: perUserLimit ? Number(perUserLimit) : null,
        scope,
        startAt: startAt || null,
        endAt: endAt || null,
        active: true,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg space-y-4 rounded-xl bg-surface p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-text">{t('admin:create_promo')}</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:code')}</label>
              <input
                className="w-full rounded border border-border bg-bg px-3 py-1.5 font-mono text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:scope')}</label>
              <input
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:label_en')}</label>
              <input
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={labelEn}
                onChange={(e) => setLabelEn(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:label_fr')}</label>
              <input
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={labelFr}
                onChange={(e) => setLabelFr(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:type')}</label>
              <select
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={type}
                onChange={(e) => setType(e.target.value as 'percent' | 'fixed')}
              >
                <option value="percent">%</option>
                <option value="fixed">Fixed</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:value')}</label>
              <input
                type="number"
                min="0"
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:min_order')}</label>
              <input
                type="number"
                min="0"
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:usage_limit')}</label>
              <input
                type="number"
                min="0"
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:per_user_limit')}</label>
              <input
                type="number"
                min="0"
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={perUserLimit}
                onChange={(e) => setPerUserLimit(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:start_at')}</label>
              <input
                type="datetime-local"
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:end_at')}</label>
              <input
                type="datetime-local"
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
              />
            </div>
          </div>
          {createMut.isError && (
            <p className="text-sm text-red-600">
              {(createMut.error as Error)?.message ?? t('admin:error')}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" size="sm" onClick={onClose}>
              {t('admin:cancel')}
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={createMut.isPending}>
              {t('admin:create')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Create Category Modal ─────────────────────────────────────────────────────

function CreateCategoryModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const createMut = useCreateCategory();
  const { data: categories } = useAdminCategories();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [parentId, setParentId] = useState('');
  const [icon, setIcon] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMut.mutate(
      {
        name,
        slug,
        ...(parentId ? { parentId } : {}),
        ...(icon ? { icon } : {}),
      },
      { onSuccess: onClose },
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md space-y-4 rounded-xl bg-surface p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-text">{t('admin:create_category')}</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="block text-sm font-medium text-text">{t('admin:name')}</label>
            <input
              className="w-full rounded border border-border bg-bg px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slug) {
                  setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'));
                }
              }}
              required
            />
          </div>
          <div className="space-y-1">
            <label className="block text-sm font-medium text-text">{t('admin:slug')}</label>
            <input
              className="w-full rounded border border-border bg-bg px-3 py-2 font-mono text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <label className="block text-sm font-medium text-text">{t('admin:parent')}</label>
            <select
              className="w-full rounded border border-border bg-bg px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
            >
              <option value="">{t('admin:none')}</option>
              {(categories ?? []).map((cat: CategoryDto) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-sm font-medium text-text">{t('admin:icon')}</label>
            <input
              className="w-full rounded border border-border bg-bg px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              placeholder="🛍️"
            />
          </div>
          {createMut.isError && (
            <p className="text-sm text-red-600">
              {(createMut.error as Error)?.message ?? t('admin:error')}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" size="sm" onClick={onClose}>
              {t('admin:cancel')}
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={createMut.isPending}>
              {t('admin:create')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Create Banner Modal ───────────────────────────────────────────────────────

function CreateBannerModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const createMut = useCreateBanner();

  const [image, setImage] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [titleFr, setTitleFr] = useState('');
  const [linkTarget, setLinkTarget] = useState('');
  const [position, setPosition] = useState('1');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMut.mutate(
      {
        image,
        titleEn: titleEn || null,
        titleFr: titleFr || null,
        linkTarget: linkTarget || null,
        position: Number(position),
        startAt: startAt || null,
        endAt: endAt || null,
        active: true,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md space-y-4 rounded-xl bg-surface p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-text">{t('admin:create_banner')}</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="block text-sm font-medium text-text">{t('admin:image_url')}</label>
            <input
              className="w-full rounded border border-border bg-bg px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="https://…"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:title_en')}</label>
              <input
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:title_fr')}</label>
              <input
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={titleFr}
                onChange={(e) => setTitleFr(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:link_target')}</label>
              <input
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={linkTarget}
                onChange={(e) => setLinkTarget(e.target.value)}
                placeholder="/products/…"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:position')}</label>
              <input
                type="number"
                min="1"
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:start_at')}</label>
              <input
                type="datetime-local"
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-text">{t('admin:end_at')}</label>
              <input
                type="datetime-local"
                className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
              />
            </div>
          </div>
          {createMut.isError && (
            <p className="text-sm text-red-600">
              {(createMut.error as Error)?.message ?? t('admin:error')}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" size="sm" onClick={onClose}>
              {t('admin:cancel')}
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={createMut.isPending}>
              {t('admin:create')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Promos tab ────────────────────────────────────────────────────────────────

function PromosTab() {
  const { t } = useTranslation(['admin', 'common']);
  const { data, isLoading } = usePromos();
  const toggleMut = useTogglePromo();
  const deleteMut = useDeletePromo();
  const [showCreate, setShowCreate] = useState(false);

  if (isLoading) return <div className="text-text-secondary">{t('common:loading')}</div>;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="primary" size="sm" onClick={() => setShowCreate(true)}>
          {t('admin:create_promo')}
        </Button>
      </div>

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
                    {promo.startAt ? formatDate(promo.startAt) : '—'}{' '}→{' '}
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

      {showCreate && <CreatePromoModal onClose={() => setShowCreate(false)} />}
    </div>
  );
}

// ── Categories tab ────────────────────────────────────────────────────────────

function CategoriesTab() {
  const { t } = useTranslation(['admin', 'common']);
  const { data, isLoading } = useAdminCategories();
  const deleteMut = useDeleteCategory();
  const [showCreate, setShowCreate] = useState(false);

  if (isLoading) return <div className="text-text-secondary">{t('common:loading')}</div>;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="primary" size="sm" onClick={() => setShowCreate(true)}>
          {t('admin:create_category')}
        </Button>
      </div>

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

      {showCreate && <CreateCategoryModal onClose={() => setShowCreate(false)} />}
    </div>
  );
}

// ── Banners tab ───────────────────────────────────────────────────────────────

function BannersTab() {
  const { t } = useTranslation(['admin', 'common']);
  const { data, isLoading } = useAdminBanners();
  const toggleMut = useToggleBanner();
  const deleteMut = useDeleteBanner();
  const [showCreate, setShowCreate] = useState(false);

  if (isLoading) return <div className="text-text-secondary">{t('common:loading')}</div>;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="primary" size="sm" onClick={() => setShowCreate(true)}>
          {t('admin:create_banner')}
        </Button>
      </div>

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
                    {banner.startAt ? formatDate(banner.startAt) : '—'}{' '}→{' '}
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

      {showCreate && <CreateBannerModal onClose={() => setShowCreate(false)} />}
    </div>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────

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

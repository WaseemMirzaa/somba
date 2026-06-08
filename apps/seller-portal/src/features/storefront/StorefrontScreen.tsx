import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useSellerStorefront, useUpdateStorefront } from '../../api/hooks/seller';
import type { StorefrontUpdateBody } from '../../api/hooks/seller';

export function StorefrontScreen() {
  const { t } = useTranslation(['common', 'seller']);
  const { data: storefront, isLoading, error } = useSellerStorefront();
  const updateStorefront = useUpdateStorefront();

  const [form, setForm] = useState<StorefrontUpdateBody>({});
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (storefront) {
      setForm({
        taglineFr: storefront.taglineFr,
        taglineEn: storefront.taglineEn,
        descriptionFr: storefront.descriptionFr,
        descriptionEn: storefront.descriptionEn,
      });
    }
  }, [storefront]);

  const setField = <K extends keyof StorefrontUpdateBody>(
    key: K,
    value: StorefrontUpdateBody[K],
  ) => setForm((f) => ({ ...f, [key]: value }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    setSaveError(null);
    try {
      await updateStorefront.mutateAsync(form);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setSaveError(t('common:error_loading'));
    }
  };

  const handleTogglePublish = async () => {
    if (!storefront) return;
    setSaveError(null);
    try {
      await updateStorefront.mutateAsync({ published: !storefront.published });
    } catch {
      setSaveError(t('common:error_loading'));
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-text-secondary">{t('common:loading')}</div>
      </div>
    );
  }

  if (error || !storefront) {
    return (
      <div className="rounded-lg border border-error bg-error/5 p-4">
        <p className="text-sm text-error">{t('common:error_loading')}</p>
      </div>
    );
  }

  const isApproved = storefront.approvalStatus === 'approved';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-text">{t('seller:storefront')}</h1>

        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              storefront.published
                ? 'bg-green-100 text-green-700'
                : 'bg-text-secondary/10 text-text-secondary'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                storefront.published ? 'bg-green-600' : 'bg-text-secondary'
              }`}
            />
            {storefront.published ? t('seller:storefront_published') : t('seller:storefront_unpublished')}
          </span>

          {isApproved ? (
            <button
              type="button"
              onClick={() => void handleTogglePublish()}
              disabled={updateStorefront.isPending}
              className={`rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 ${
                storefront.published
                  ? 'border border-border text-text hover:bg-bg-hover'
                  : 'bg-primary text-on-primary hover:bg-primary/90'
              }`}
            >
              {storefront.published
                ? t('seller:storefront_unpublish')
                : t('seller:storefront_publish')}
            </button>
          ) : (
            <span className="rounded-lg border border-border px-3 py-1.5 text-xs text-text-secondary">
              {t('seller:not_approved')}
            </span>
          )}
        </div>
      </div>

      {/* Store info card */}
      <div className="rounded-xl border border-border bg-bg-surface">
        {storefront.banner ? (
          <div className="h-32 overflow-hidden rounded-t-xl">
            <img src={storefront.banner} alt="banner" className="h-full w-full object-cover" />
          </div>
        ) : (
          <div className="h-32 rounded-t-xl bg-primary/10" />
        )}
        <div className="flex items-start gap-4 p-5 pt-0">
          <div className="-mt-8 h-16 w-16 overflow-hidden rounded-xl border-4 border-bg-surface shadow-md">
            {storefront.logo ? (
              <img src={storefront.logo} alt="logo" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-primary text-2xl font-bold text-on-primary">
                {storefront.businessName.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="mt-2">
            <p className="font-semibold text-text">{storefront.businessName}</p>
            {storefront.slug && (
              <p className="text-sm text-text-secondary">somba.com/stores/{storefront.slug}</p>
            )}
            <span
              className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                storefront.approvalStatus === 'approved'
                  ? 'bg-green-100 text-green-700'
                  : storefront.approvalStatus === 'rejected'
                    ? 'bg-error/10 text-error'
                    : 'bg-primary/10 text-primary'
              }`}
            >
              {t(`seller:approval_${storefront.approvalStatus}`)}
            </span>
          </div>
        </div>
      </div>

      {/* Editable fields */}
      <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
        <h2 className="text-base font-semibold text-text">{t('seller:storefront_details')}</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-text-secondary">
              {t('seller:tagline_fr')}
            </label>
            <input
              type="text"
              value={form.taglineFr ?? ''}
              onChange={(e) => setField('taglineFr', e.target.value || null)}
              className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="Votre slogan en français"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-text-secondary">
              {t('seller:tagline_en')}
            </label>
            <input
              type="text"
              value={form.taglineEn ?? ''}
              onChange={(e) => setField('taglineEn', e.target.value || null)}
              className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="Your tagline in English"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-text-secondary">
            {t('seller:desc_fr')}
          </label>
          <textarea
            value={form.descriptionFr ?? ''}
            onChange={(e) => setField('descriptionFr', e.target.value || null)}
            rows={3}
            className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            placeholder="Décrivez votre boutique en français"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-text-secondary">
            {t('seller:desc_en')}
          </label>
          <textarea
            value={form.descriptionEn ?? ''}
            onChange={(e) => setField('descriptionEn', e.target.value || null)}
            rows={3}
            className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            placeholder="Describe your store in English"
          />
        </div>

        {saveError && (
          <div className="rounded-lg border border-error bg-error/5 px-4 py-2">
            <p className="text-sm text-error">{saveError}</p>
          </div>
        )}

        {saved && (
          <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-2">
            <p className="text-sm text-green-700">{t('seller:storefront_saved')}</p>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={updateStorefront.isPending}
            className="rounded-lg bg-primary px-6 py-2 text-sm font-medium text-on-primary hover:bg-primary/90 disabled:opacity-50"
          >
            {updateStorefront.isPending ? t('common:loading') : t('common:actions.save')}
          </button>
        </div>
      </form>
    </div>
  );
}

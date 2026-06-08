import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { ProductUpsertBody, SellerProductItem } from '../../api/hooks/seller';
import { useCreateProduct, useUpdateProduct } from '../../api/hooks/seller';

interface Props {
  product?: SellerProductItem | null;
  onClose: () => void;
}

const DEFAULT_FORM: ProductUpsertBody = {
  titleFr: '',
  titleEn: '',
  descriptionFr: '',
  descriptionEn: '',
  categoryId: '',
  basePrice: 0,
  compareAtPrice: null,
  sku: '',
  tags: [],
  status: 'draft',
};

export function ProductFormModal({ product, onClose }: Props) {
  const { t } = useTranslation(['common', 'seller']);
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const isEdit = !!product;

  const [form, setForm] = useState<ProductUpsertBody>(DEFAULT_FORM);
  const [tagsInput, setTagsInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (product) {
      setForm({
        titleFr: '',
        titleEn: product.title,
        descriptionFr: '',
        descriptionEn: '',
        categoryId: product.categoryId,
        basePrice: product.basePrice,
        compareAtPrice: product.compareAtPrice,
        sku: null,
        tags: [],
        status: 'active',
      });
    }
  }, [product]);

  const setField = <K extends keyof ProductUpsertBody>(key: K, value: ProductUpsertBody[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const body: ProductUpsertBody = {
      ...form,
      tags: tagsInput
        ? tagsInput
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : [],
    };
    try {
      if (isEdit && product) {
        await updateProduct.mutateAsync({ id: product.id, body });
      } else {
        await createProduct.mutateAsync(body);
      }
      onClose();
    } catch {
      setError(t('common:error_loading'));
    }
  };

  const isPending = createProduct.isPending || updateProduct.isPending;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-lg rounded-2xl border border-border bg-bg-surface shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-lg font-semibold text-text">
            {isEdit ? t('seller:edit_product') : t('seller:add_product')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-text-secondary hover:bg-bg-hover hover:text-text"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-text-secondary">
                {t('seller:product_title_fr')}
              </label>
              <input
                type="text"
                value={form.titleFr ?? ''}
                onChange={(e) => setField('titleFr', e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="Titre en français"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-text-secondary">
                {t('seller:product_title_en')}
              </label>
              <input
                type="text"
                value={form.titleEn ?? ''}
                onChange={(e) => setField('titleEn', e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="Title in English"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-text-secondary">
              {t('seller:product_desc_fr')}
            </label>
            <textarea
              value={form.descriptionFr ?? ''}
              onChange={(e) => setField('descriptionFr', e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="Description en français"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-text-secondary">
              {t('seller:product_desc_en')}
            </label>
            <textarea
              value={form.descriptionEn ?? ''}
              onChange={(e) => setField('descriptionEn', e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="Description in English"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-text-secondary">
              {t('seller:category')} <span className="text-error">*</span>
            </label>
            <input
              type="text"
              required
              value={form.categoryId}
              onChange={(e) => setField('categoryId', e.target.value)}
              className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="cat_electronics"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-text-secondary">
                {t('seller:base_price')} <span className="text-error">*</span>
              </label>
              <input
                type="number"
                required
                min={0}
                step="0.01"
                value={form.basePrice}
                onChange={(e) => setField('basePrice', Number(e.target.value))}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-text-secondary">
                {t('seller:compare_at_price')}
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.compareAtPrice ?? ''}
                onChange={(e) =>
                  setField('compareAtPrice', e.target.value ? Number(e.target.value) : null)
                }
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-text-secondary">
                {t('seller:sku')}
              </label>
              <input
                type="text"
                value={form.sku ?? ''}
                onChange={(e) => setField('sku', e.target.value || null)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="SKU-001"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-text-secondary">
                {t('seller:product_status')}
              </label>
              <select
                value={form.status}
                onChange={(e) => setField('status', e.target.value as 'active' | 'draft')}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="draft">{t('seller:status_draft')}</option>
                <option value="active">{t('seller:status_active')}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-text-secondary">
              {t('seller:tags')}
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="audio, bluetooth, deal"
            />
            <p className="mt-1 text-xs text-text-secondary">{t('seller:tags_hint')}</p>
          </div>

          {error && (
            <div className="rounded-lg border border-error bg-error/5 px-4 py-2">
              <p className="text-sm text-error">{error}</p>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border px-4 py-2 text-sm text-text hover:bg-bg-hover"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-primary px-6 py-2 text-sm font-medium text-on-primary hover:bg-primary/90 disabled:opacity-50"
            >
              {isPending ? t('common:loading') : t('common:actions.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

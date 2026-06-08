import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSellerProducts, useDeleteProduct, type SellerProductItem } from '../../api/hooks/seller';
import { ProductFormModal } from './ProductFormModal';

export function ProductsScreen() {
  const { t } = useTranslation(['common', 'seller']);
  const [page, setPage] = useState(1);
  const { data: products, isLoading, error } = useSellerProducts(page, 20);
  const deleteProduct = useDeleteProduct();

  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<SellerProductItem | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const openCreate = () => {
    setEditTarget(null);
    setModalOpen(true);
  };

  const openEdit = (p: SellerProductItem) => {
    setEditTarget(p);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    await deleteProduct.mutateAsync(id);
    setDeleteConfirmId(null);
  };

  const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`;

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

  const totalPages = products ? Math.ceil(products.total / 20) : 1;

  return (
    <>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold text-text">{t('seller:products')}</h1>
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary/90"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            {t('seller:add_product')}
          </button>
        </div>

        {!products || products.rows.length === 0 ? (
          <div className="rounded-lg border border-border bg-bg-surface p-12 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <svg className="h-6 w-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10" />
              </svg>
            </div>
            <p className="font-medium text-text">{t('seller:no_products')}</p>
            <p className="mt-1 text-sm text-text-secondary">{t('seller:no_products_hint')}</p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:bg-primary/90"
            >
              {t('seller:add_product')}
            </button>
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:product')}
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:base_price')}
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:category')}
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:stock')}
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {products.rows.map((item) => (
                    <tr key={item.id} className="hover:bg-bg-hover">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.title}
                              className="h-10 w-10 rounded-lg object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                              <svg className="h-5 w-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                            </div>
                          )}
                          <span className="text-sm font-medium text-text">{item.title}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-text">
                        <span>{formatCurrency(item.basePrice)}</span>
                        {item.compareAtPrice != null && (
                          <span className="ml-2 text-xs text-text-secondary line-through">
                            {formatCurrency(item.compareAtPrice)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-text-secondary">{item.categoryId}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${
                            item.inStock
                              ? 'bg-green-100 text-green-700'
                              : 'bg-error/10 text-error'
                          }`}
                        >
                          {item.inStock ? t('seller:in_stock') : t('seller:out_of_stock')}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="text-sm font-medium text-primary hover:underline"
                          >
                            {t('common:actions.edit')}
                          </button>
                          {deleteConfirmId === item.id ? (
                            <span className="flex items-center gap-1 text-sm">
                              <button
                                type="button"
                                onClick={() => void handleDelete(item.id)}
                                disabled={deleteProduct.isPending}
                                className="font-medium text-error hover:underline disabled:opacity-50"
                              >
                                {t('common:actions.confirm')}
                              </button>
                              <span className="text-border">·</span>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(null)}
                                className="text-text-secondary hover:underline"
                              >
                                {t('common:actions.cancel')}
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(item.id)}
                              className="text-sm text-text-secondary hover:text-error hover:underline"
                            >
                              {t('common:actions.delete')}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="rounded-lg border border-border bg-bg-surface px-4 py-2 text-sm text-text disabled:opacity-50"
            >
              {t('common:previous')}
            </button>
            <span className="text-sm text-text-secondary">
              {t('common:page_of', { current: page, total: totalPages })}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="rounded-lg border border-border bg-bg-surface px-4 py-2 text-sm text-text disabled:opacity-50"
            >
              {t('common:next')}
            </button>
          </div>
        )}
      </div>

      {modalOpen && (
        <ProductFormModal
          product={editTarget}
          onClose={() => {
            setModalOpen(false);
            setEditTarget(null);
          }}
        />
      )}
    </>
  );
}

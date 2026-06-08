import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@somba/ui-web';
import { Card } from '../../components/Card';
import { useAdminReviews, useHideReview, type ReviewDto } from '../../api/hooks/admin';
import { formatDate } from '../../lib/format';

export function ReviewsScreen() {
  const { t } = useTranslation(['admin', 'common']);
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAdminReviews(page);
  const hideMut = useHideReview();

  const handleHide = (id: string) => {
    if (window.confirm(t('admin:confirm_hide_review'))) {
      hideMut.mutate(id);
    }
  };

  if (isLoading) {
    return <div className="text-text-secondary">{t('common:loading')}</div>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text">{t('admin:reviews')}</h1>

      <div className="space-y-3">
        {data?.rows.map((review: ReviewDto) => (
          <Card key={review.id}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-text">{review.productName}</span>
                  <span className="rounded bg-yellow-100 px-2 py-0.5 text-xs text-yellow-800">
                    {'★'.repeat(review.rating)}{'☆'.repeat(Math.max(0, 5 - review.rating))}
                  </span>
                  {review.hidden && (
                    <span className="rounded bg-red-100 px-2 py-0.5 text-xs text-red-800">
                      {t('admin:hidden')}
                    </span>
                  )}
                </div>
                <p className="text-sm text-text">{review.body}</p>
                <p className="text-xs text-text-secondary">
                  {t('admin:reviewer')}: {review.buyerName} · {formatDate(review.createdAt)}
                </p>
                <p className="font-mono text-xs text-text-secondary">{review.productId}</p>
              </div>
              {!review.hidden && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleHide(review.id)}
                  loading={hideMut.isPending}
                >
                  {t('admin:hide_review')}
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      {data?.rows.length === 0 && (
        <div className="text-center text-text-secondary">{t('admin:no_reviews')}</div>
      )}

      {data && data.total > 20 && (
        <div className="flex items-center justify-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            {t('admin:previous')}
          </Button>
          <span className="text-sm text-text-secondary">
            {t('admin:page')} {page}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPage((p) => p + 1)}
            disabled={(data.rows.length ?? 0) < 20}
          >
            {t('admin:next')}
          </Button>
        </div>
      )}
    </div>
  );
}

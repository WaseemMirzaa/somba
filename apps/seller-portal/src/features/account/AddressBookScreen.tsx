import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, EmptyState, Modal, Skeleton, useToast } from '@somba/ui-web';
import { useAddresses, useCreateAddress, useDeleteAddress, useUpdateAddress } from '../../api/hooks/account';
import { AddressFormModal } from './AddressFormModal';
import { ApiError, errorKey } from '../../api/errors';
import type { Address } from '@somba/contracts';

export function AddressBookScreen() {
  const { t } = useTranslation('account');
  const { toast } = useToast();
  const { data: addresses = [], isLoading, refetch } = useAddresses();
  const create = useCreateAddress();
  const update = useUpdateAddress();
  const del = useDeleteAddress();
  const [editing, setEditing] = useState<Address | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Address | null>(null);

  if (isLoading) {
    return (
      <div className="mt-6 space-y-3">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold">{t('addresses.title')}</h1>
        <Button onClick={() => setAdding(true)}>{t('common:actions.add')}</Button>
      </div>
      {addresses.length === 0 ? (
        <EmptyState title={t('addresses.empty')} action={<Button onClick={() => setAdding(true)}>{t('addresses.add')}</Button>} />
      ) : (
        <ul className="mt-6 space-y-3">
          {addresses.map((a) => (
            <li key={a.id} className="rounded-lg border border-line bg-surface p-4">
              <p className="font-medium">{a.recipient}</p>
              <p className="text-sm text-muted">{a.street}, {a.commune}, {a.city}</p>
              {a.isDefault ? <span className="text-xs text-accent">{t('addresses.default')}</span> : null}
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => setEditing(a)}>{t('addresses.edit')}</Button>
                <Button size="sm" variant="danger" onClick={() => setDeleting(a)}>{t('common:actions.delete', { defaultValue: 'Supprimer' })}</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <AddressFormModal
        open={adding || !!editing}
        address={editing}
        onClose={() => { setAdding(false); setEditing(null); }}
        onSave={async (body) => {
          if (editing) await update.mutateAsync({ id: editing.id, body });
          else await create.mutateAsync(body);
          toast({ message: t('addresses.saved'), tone: 'success' });
          setAdding(false);
          setEditing(null);
        }}
      />
      <Modal open={!!deleting} onClose={() => setDeleting(null)} title={t('addresses.deleteConfirm')}
        footer={<><Button variant="ghost" onClick={() => setDeleting(null)}>{t('common:actions.cancel', { defaultValue: 'Annuler' })}</Button>
        <Button variant="danger" onClick={async () => {
          if (!deleting) return;
          try {
            await del.mutateAsync(deleting.id);
            toast({ message: t('addresses.deleted'), tone: 'success' });
          } catch (e) {
            const code = e instanceof ApiError ? e.code : 'INTERNAL';
            toast({ message: t(errorKey(code)), tone: 'error' });
            if (code === 'ACCOUNT.ADDRESS_NOT_FOUND') {
              void refetch();
            }
          } finally {
            setDeleting(null);
          }
        }}>{t('common:actions.delete', { defaultValue: 'Supprimer' })}</Button></>}>
        <p>{t('addresses.deleteConfirm')}</p>
      </Modal>
    </div>
  );
}

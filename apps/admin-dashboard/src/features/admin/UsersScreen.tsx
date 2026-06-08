import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@somba/ui-web';
import { Card } from '../../components/Card';
import { useAdminUsers, useSuspendUser, useUnsuspendUser, useBanUser } from '../../api/hooks/admin';
import { formatDate } from '../../lib/format';
import type { PublicUser, Role, UserStatus } from '@somba/contracts';

const ROLES: Role[] = ['buyer', 'seller', 'rider', 'warehouse', 'sub_admin', 'super_admin'];
const STATUSES: UserStatus[] = ['active', 'pending_verification', 'suspended', 'banned'];

const statusBadgeClass: Record<UserStatus, string> = {
  active: 'bg-green-100 text-green-800',
  pending_verification: 'bg-yellow-100 text-yellow-800',
  suspended: 'bg-orange-100 text-orange-800',
  banned: 'bg-red-100 text-red-800',
};

const roleBadgeClass: Record<Role, string> = {
  guest: 'bg-gray-100 text-gray-600',
  buyer: 'bg-blue-100 text-blue-800',
  seller: 'bg-purple-100 text-purple-800',
  rider: 'bg-cyan-100 text-cyan-800',
  warehouse: 'bg-teal-100 text-teal-800',
  sub_admin: 'bg-orange-100 text-orange-800',
  super_admin: 'bg-red-100 text-red-800',
};

export function UsersScreen() {
  const { t } = useTranslation(['admin', 'common']);
  const [roleFilter, setRoleFilter] = useState<Role | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<UserStatus | undefined>(undefined);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useAdminUsers(roleFilter, statusFilter, page);
  const suspendMut = useSuspendUser();
  const unsuspendMut = useUnsuspendUser();
  const banMut = useBanUser();

  const handleSuspend = (id: string) => {
    const reason = prompt(t('admin:suspend_reason'));
    if (reason) {
      suspendMut.mutate({ id, reason });
    }
  };

  const handleUnsuspend = (id: string) => {
    unsuspendMut.mutate(id);
  };

  const handleBan = (id: string) => {
    if (window.confirm(t('admin:confirm_ban'))) {
      banMut.mutate(id);
    }
  };

  if (isLoading) {
    return <div className="text-text-secondary">{t('common:loading')}</div>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text">{t('admin:user_management')}</h1>

      <div className="flex flex-wrap gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-text-secondary">
            {t('admin:role')}
          </p>
          <div className="flex flex-wrap gap-1">
            <Button
              variant={roleFilter === undefined ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => { setRoleFilter(undefined); setPage(1); }}
            >
              {t('admin:all')}
            </Button>
            {ROLES.map((r) => (
              <Button
                key={r}
                variant={roleFilter === r ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => { setRoleFilter(r); setPage(1); }}
              >
                {r}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-text-secondary">
            {t('admin:status')}
          </p>
          <div className="flex flex-wrap gap-1">
            <Button
              variant={statusFilter === undefined ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => { setStatusFilter(undefined); setPage(1); }}
            >
              {t('admin:all')}
            </Button>
            {STATUSES.map((s) => (
              <Button
                key={s}
                variant={statusFilter === s ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => { setStatusFilter(s); setPage(1); }}
              >
                {t(`enums:user_status.${s}`)}
              </Button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {data?.rows.map((user: PublicUser) => (
          <Card key={user.id}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-text">{user.name}</span>
                  <span className={`rounded px-2 py-0.5 text-xs ${roleBadgeClass[user.role] ?? 'bg-gray-100 text-gray-600'}`}>
                    {user.role}
                  </span>
                  <span className={`rounded px-2 py-0.5 text-xs ${statusBadgeClass[user.status] ?? 'bg-gray-100 text-gray-600'}`}>
                    {t(`enums:user_status.${user.status}`)}
                  </span>
                </div>
                <p className="text-sm text-text-secondary">
                  {user.email ?? t('admin:no_email')}
                  {user.phone ? ` · ${user.phone}` : ''}
                </p>
                <p className="text-xs font-mono text-text-secondary">{user.id}</p>
                <p className="text-xs text-text-secondary">
                  {t('admin:registered_at')}: {formatDate(user.createdAt)}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                {user.status === 'active' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleSuspend(user.id)}
                    loading={suspendMut.isPending}
                  >
                    {t('admin:suspend')}
                  </Button>
                )}
                {user.status === 'suspended' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleUnsuspend(user.id)}
                    loading={unsuspendMut.isPending}
                  >
                    {t('admin:unsuspend')}
                  </Button>
                )}
                {user.status !== 'banned' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleBan(user.id)}
                    loading={banMut.isPending}
                  >
                    {t('admin:ban')}
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {data?.rows.length === 0 && (
        <div className="text-center text-text-secondary">{t('admin:no_users')}</div>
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
            disabled={data.rows.length < 20}
          >
            {t('admin:next')}
          </Button>
        </div>
      )}
    </div>
  );
}

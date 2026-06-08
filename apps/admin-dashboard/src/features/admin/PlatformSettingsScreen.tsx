import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@somba/ui-web';
import { Card } from '../../components/Card';
import { usePlatformSettings, useUpdateSetting, type PlatformSettingDto } from '../../api/hooks/admin';
import { formatDateTime } from '../../lib/format';

const EDITABLE_KEYS = [
  'default_commission_rate',
  'cod_max_order_value',
  'cod_enabled',
  'cod_clearance_days',
  'payout_schedule',
  'returns_policy',
  'reservation_ttl_minutes',
  'rider_task_fee',
];

function SettingRow({
  setting,
  onSave,
  saving,
}: {
  setting: PlatformSettingDto;
  onSave: (key: string, value: unknown) => void;
  saving: boolean;
}) {
  const { t } = useTranslation(['admin']);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(JSON.stringify(setting.value, null, 2));
  const [parseError, setParseError] = useState<string | null>(null);

  const handleSave = () => {
    try {
      const parsed: unknown = JSON.parse(draft);
      setParseError(null);
      onSave(setting.settingKey, parsed);
      setEditing(false);
    } catch {
      setParseError(t('admin:invalid_json'));
    }
  };

  const canEdit = EDITABLE_KEYS.includes(setting.settingKey);

  return (
    <Card>
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <p className="font-mono text-sm font-semibold text-text">{setting.settingKey}</p>
            <p className="text-xs text-text-secondary">
              {t('admin:updated_at')}: {formatDateTime(setting.updatedAt)}
            </p>
          </div>
          {canEdit && !editing && (
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
              {t('admin:edit')}
            </Button>
          )}
        </div>

        {editing ? (
          <div className="space-y-2">
            <textarea
              className="w-full rounded border border-border bg-bg p-2 font-mono text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
              rows={5}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            {parseError && <p className="text-xs text-red-600">{parseError}</p>}
            <div className="flex gap-2">
              <Button variant="primary" size="sm" onClick={handleSave} loading={saving}>
                {t('admin:save')}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setEditing(false);
                  setDraft(JSON.stringify(setting.value, null, 2));
                  setParseError(null);
                }}
              >
                {t('admin:cancel')}
              </Button>
            </div>
          </div>
        ) : (
          <pre className="overflow-x-auto rounded bg-bg-subtle p-3 font-mono text-xs text-text-secondary">
            {JSON.stringify(setting.value, null, 2)}
          </pre>
        )}
      </div>
    </Card>
  );
}

export function PlatformSettingsScreen() {
  const { t } = useTranslation(['admin', 'common']);
  const { data, isLoading } = usePlatformSettings();
  const updateMut = useUpdateSetting();

  if (isLoading) {
    return <div className="text-text-secondary">{t('common:loading')}</div>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text">{t('admin:platform_settings')}</h1>

      <div className="space-y-4">
        {(data ?? []).map((setting: PlatformSettingDto) => (
          <SettingRow
            key={setting.id}
            setting={setting}
            saving={updateMut.isPending}
            onSave={(key, value) => updateMut.mutate({ key, value })}
          />
        ))}
      </div>

      {data?.length === 0 && (
        <div className="text-center text-text-secondary">{t('admin:no_settings')}</div>
      )}
    </div>
  );
}

export function LanguageSwitcher({
  value,
  onChange,
  labels,
}: {
  value: 'fr' | 'en';
  onChange: (l: 'fr' | 'en') => void;
  labels: { fr: string; en: string };
}) {
  return (
    <div className="inline-flex rounded-pill border border-line p-1">
      {(['fr', 'en'] as const).map((lng) => (
        <button
          key={lng}
          type="button"
          onClick={() => onChange(lng)}
          className={`rounded-pill px-3 py-1 text-sm font-medium transition-colors ${
            value === lng ? 'bg-primary text-on-primary' : 'text-ink-2'
          }`}
        >
          {labels[lng]}
        </button>
      ))}
    </div>
  );
}

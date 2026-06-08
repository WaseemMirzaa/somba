export const AGED_WARNING_HOURS = 24;
export const AGED_CRITICAL_HOURS = 48;

/** hours since the ISO timestamp; null-safe (returns null if input null/invalid) */
export function hoursSince(iso: string | null): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return (Date.now() - d.getTime()) / 3_600_000;
}

/** 'critical' | 'warning' | null based on thresholds */
export function ageTone(iso: string | null): 'critical' | 'warning' | null {
  const h = hoursSince(iso);
  if (h === null) return null;
  if (h >= AGED_CRITICAL_HOURS) return 'critical';
  if (h >= AGED_WARNING_HOURS) return 'warning';
  return null;
}

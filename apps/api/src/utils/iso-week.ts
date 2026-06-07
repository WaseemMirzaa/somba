/**
 * Returns the ISO-8601 week key for a given date in the format `YYYY-Www`.
 * Used as the `period` key in rider_earnings rows.
 * Example: 2026-06-08 → "2026-W24"
 */
export function isoWeek(d: Date): string {
  // Clone the date and shift to Thursday of the same ISO week
  // (ISO week starts Monday; Thursday is the reference day)
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  // Set to the nearest Thursday: current date + 4 - current day number (Mon=1..Sun=7)
  const dayOfWeek = date.getUTCDay() || 7; // Sunday (0) → 7
  date.setUTCDate(date.getUTCDate() + 4 - dayOfWeek);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((date.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

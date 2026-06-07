export interface ZoneRow {
  id: string;
  city: string;
  name: string;
}

/** Resolve delivery zone from address city + commune (name match, case-insensitive). */
export function resolveZoneId(
  city: string,
  commune: string,
  zones: ZoneRow[],
): string | null {
  const communeNorm = commune.trim().toLowerCase();
  const cityNorm = city.trim().toLowerCase();
  const match = zones.find(
    (z) => z.city.trim().toLowerCase() === cityNorm && z.name.trim().toLowerCase() === communeNorm,
  );
  return match?.id ?? null;
}

export interface PagingOptions {
  page: number;
  limit: number;
  sort: string | undefined;
}

/**
 * Parses and clamps pagination query parameters.
 * limit is clamped to [1, 100], default 20.
 * page must be >= 1, default 1.
 */
export function parsePaging(q: {
  page?: string | number;
  limit?: string | number;
  sort?: string;
}): PagingOptions {
  const page = Math.max(1, Number(q.page) || 1);
  const rawLimit = Number(q.limit) || 20;
  const limit = Math.min(100, Math.max(1, rawLimit));
  const sort = q.sort || undefined;
  return { page, limit, sort };
}

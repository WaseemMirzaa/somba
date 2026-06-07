export interface SuccessEnvelope<T> {
  ok: true;
  data: T;
  meta?: PaginationMeta;
}

export interface ErrorEnvelope {
  ok: false;
  error: { code: string; fields?: Record<string, string>; requestId: string };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

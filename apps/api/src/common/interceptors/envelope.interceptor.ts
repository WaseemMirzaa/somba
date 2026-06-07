import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import type { SuccessEnvelope, PaginationMeta } from '@somba/contracts';

type ListPayload<T> = { data: T[]; meta: PaginationMeta };

/**
 * Wraps every successful controller response in the standard envelope:
 *   { ok: true, data: T }
 * List endpoints that return { data: T[], meta: PaginationMeta } are wrapped as:
 *   { ok: true, data: T[], meta: PaginationMeta }
 * Does not double-wrap if the value already has ok===false (error path handled by filter).
 */
@Injectable()
export class EnvelopeInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<SuccessEnvelope<unknown>> {
    return next.handle().pipe(
      map((value: unknown) => {
        // Already an error envelope — pass through (should not happen here, filter handles it)
        if (value !== null && typeof value === 'object' && (value as { ok?: unknown }).ok === false) {
          return value as SuccessEnvelope<unknown>;
        }

        // List payload: { data: [...], meta: { page, limit, total, totalPages } }
        if (
          value !== null &&
          typeof value === 'object' &&
          'data' in value &&
          'meta' in value &&
          Array.isArray((value as ListPayload<unknown>).data)
        ) {
          const lp = value as ListPayload<unknown>;
          return { ok: true as const, data: lp.data, meta: lp.meta };
        }

        return { ok: true as const, data: value };
      }),
    );
  }
}

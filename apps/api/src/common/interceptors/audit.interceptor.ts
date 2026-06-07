import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import type { Request } from 'express';
import { AUDIT_RECORDER, type IAuditRecorder } from '../interfaces/audit-recorder';
import { AUDIT_KEY, type AuditMeta } from '../decorators/audit.decorator';

/**
 * When a route carries @Audit(action, entity), records an audit log entry
 * after a successful response via the IAuditRecorder.
 * In Phase 1 the recorder is the TEMP no-op fallback; U8 overrides it with AuditService.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    @Inject(AUDIT_RECORDER) private readonly audit: IAuditRecorder,
  ) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const meta = this.reflector.getAllAndOverride<AuditMeta | undefined>(AUDIT_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);

    if (!meta) {
      return next.handle();
    }

    const request = ctx.switchToHttp().getRequest<Request>();

    return next.handle().pipe(
      tap((data) => {
        const actorId = request.user?.id ?? null;
        const entityId =
          data !== null &&
          typeof data === 'object' &&
          'id' in data &&
          typeof (data as { id?: unknown }).id === 'string'
            ? (data as { id: string }).id
            : null;

        // Fire-and-forget; audit failure must not affect the response
        this.audit
          .record({
            actorId,
            action: meta.action,
            entity: meta.entity,
            entityId,
            before: null,
            after: data,
            reason: (request.body as { reason?: string })?.reason ?? null,
          })
          .catch((err) => console.error('[AuditInterceptor] record failed', err));
      }),
    );
  }
}

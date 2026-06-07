import {
  CallHandler,
  ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import type { Request, Response } from 'express';
import type { IIdempotencyRepository } from '../../datasource/interfaces/idempotency.repository.interface';
import { REPO } from '../../config/constants';
import { IDEMPOTENT_KEY } from '../decorators/idempotent.decorator';

/**
 * Handles idempotency for routes decorated with @Idempotent().
 * On first call: proceeds normally and stores the response snapshot keyed by Idempotency-Key header.
 * On repeated calls with the same key: short-circuits and replays the stored snapshot.
 * Routes without @Idempotent() are passed through without any idempotency logic.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    @Inject(REPO.IDEMPOTENCY) private readonly idempotencyRepo: IIdempotencyRepository,
  ) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const isIdempotent = this.reflector.getAllAndOverride<boolean>(IDEMPOTENT_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);

    if (!isIdempotent) {
      return next.handle();
    }

    const request = ctx.switchToHttp().getRequest<Request>();
    const response = ctx.switchToHttp().getResponse<Response>();
    const key = request.headers['idempotency-key'] as string | undefined;

    if (!key) {
      // No key supplied — proceed normally (idempotency is opt-in via header)
      return next.handle();
    }

    const endpoint = `${request.method} ${request.path}`;

    // Perform idempotency check asynchronously
    return new Observable((subscriber) => {
      this.idempotencyRepo
        .findByKey(key)
        .then((existing) => {
          if (existing) {
            // Replay stored snapshot
            response.status(existing.statusCode);
            subscriber.next(existing.responseSnapshot);
            subscriber.complete();
          } else {
            // First execution — proceed and capture response
            next
              .handle()
              .pipe(
                tap((data) => {
                  const statusCode = response.statusCode || HttpStatus.OK;
                  // Fire-and-forget save; do not await to avoid blocking the response
                  this.idempotencyRepo
                    .save({ keyValue: key, endpoint, responseSnapshot: data, statusCode })
                    .catch((err) => console.error('[IdempotencyInterceptor] save failed', err));
                }),
              )
              .subscribe({
                next: (v) => subscriber.next(v),
                error: (e) => subscriber.error(e),
                complete: () => subscriber.complete(),
              });
          }
        })
        .catch((err) => subscriber.error(err));
    });
  }
}

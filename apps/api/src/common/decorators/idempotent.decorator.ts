import { SetMetadata } from '@nestjs/common';

export const IDEMPOTENT_KEY = 'idempotent';

/** Mark a route as idempotent; activates the IdempotencyInterceptor logic. */
export const Idempotent = () => SetMetadata(IDEMPOTENT_KEY, true);

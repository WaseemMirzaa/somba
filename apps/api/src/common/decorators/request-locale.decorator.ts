import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { Locale } from '@somba/contracts';

/** Injects locale from req.context (set by RequestContextMiddleware). */
export const RequestLocale = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Locale => {
    const request = ctx.switchToHttp().getRequest<Request>();
    return request.context?.locale ?? 'fr';
  },
);

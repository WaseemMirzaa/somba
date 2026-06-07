import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { PublicUser } from '@somba/contracts';

/** Injects the authenticated user from req.user (or null for public routes). */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): PublicUser | null => {
    const request = ctx.switchToHttp().getRequest<Request>();
    return request.user ?? null;
  },
);

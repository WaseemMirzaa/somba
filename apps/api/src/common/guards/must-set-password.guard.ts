import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppError } from '../../utils/errors';

/**
 * Applied locally on the /auth/first-password route.
 * Allows the request only when req.user.mustSetPassword === true.
 * If it's already false (password already set), throw 409 to signal the gate.
 */
@Injectable()
export class MustSetPasswordGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const user = request.user;

    if (!user || !user.mustSetPassword) {
      // Already set — reject with the designated code
      throw new AppError('AUTH.MUST_SET_PASSWORD', 409);
    }

    return true;
  }
}

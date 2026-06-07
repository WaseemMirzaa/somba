import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Inject,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Role, Capability } from '@somba/contracts';
import { ROLE_CAPABILITIES } from '@somba/contracts';
import type { ISubAdminPermRepository } from '../../datasource/interfaces/sub-admin-perm.repository.interface';
import { REPO } from '../../config/constants';
import { AppError } from '../../utils/errors';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { CAPABILITIES_KEY } from '../decorators/capabilities.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(REPO.SUB_ADMIN_PERM) private readonly subAdminPermRepo: ISubAdminPermRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const capabilities = this.reflector.getAllAndOverride<Capability[] | undefined>(
      CAPABILITIES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // No role/capability restriction → allow
    if (!roles && !capabilities) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    // super_admin is a wildcard — allow everything
    if (user.role === 'super_admin') {
      return true;
    }

    // Role check
    if (roles && !roles.includes(user.role as Role)) {
      throw new AppError('RBAC.FORBIDDEN', 403);
    }

    // Capability check
    if (capabilities && capabilities.length > 0) {
      let userCaps: string[] = ROLE_CAPABILITIES[user.role] ?? [];

      // sub_admin gets additional per-row capabilities
      if (user.role === 'sub_admin') {
        const grantedCaps = await this.subAdminPermRepo.findCapabilities(user.id);
        userCaps = [...userCaps, ...grantedCaps];
      }

      for (const required of capabilities) {
        if (!userCaps.includes(required)) {
          throw new AppError('RBAC.FORBIDDEN', 403);
        }
      }
    }

    return true;
  }
}

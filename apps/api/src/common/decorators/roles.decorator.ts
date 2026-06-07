import { SetMetadata } from '@nestjs/common';
import type { Role } from '@somba/contracts';

export const ROLES_KEY = 'roles';

/** Restrict a route to users with one of the given roles. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

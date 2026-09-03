import { SetMetadata } from '@nestjs/common';

export type RoleKey = 'OWNER' | 'MANAGER' | 'ACCOUNTANT' | 'VIEWER';

export const ROLES_KEY = 'roles';

/** Restrict a route to one or more roles. Enforced by RolesGuard. */
export const Roles = (...roles: RoleKey[]) => SetMetadata(ROLES_KEY, roles);

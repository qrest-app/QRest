import { SetMetadata } from '@nestjs/common';

/**
 * `@Roles('MANAGER', 'ADMIN')` — marks the roles allowed on a route.
 *
 * It only attaches metadata; enforcement is the global RolesGuard's job
 * (WBS 5.3, registered as APP_GUARD in AppModule). The guard reads ROLES_KEY and
 * answers 403 when the caller's role is not listed. Defined here so controllers
 * built before the guard (e.g. TriageController, WBS 5.7) can already declare
 * their access rule; until the guard is wired the metadata is simply inert.
 */
export const ROLES_KEY = 'roles';

export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

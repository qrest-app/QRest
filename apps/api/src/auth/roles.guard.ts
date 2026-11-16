import { Injectable } from '@nestjs/common';

/**
 * RolesGuard (WBS 5.3). Planned methods, from backend-services.puml:
 * canActivate: 403 when the role does not match @Roles(); registered globally in AppModule.
 * Empty in the skeleton; the owner adds the methods and their dependencies.
 */
@Injectable()
export class RolesGuard {}

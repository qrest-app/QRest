import { Injectable } from '@nestjs/common';

/**
 * JwtAuthGuard (WBS 5.3). Planned methods, from backend-services.puml:
 * canActivate: 401 without a valid access token; registered globally in AppModule.
 * Empty in the skeleton; the owner adds the methods and their dependencies.
 */
@Injectable()
export class JwtAuthGuard {}

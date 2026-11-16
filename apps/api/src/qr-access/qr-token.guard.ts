import { Injectable } from '@nestjs/common';

/**
 * QrTokenGuard (WBS 5.3). Planned methods, from backend-services.puml:
 * canActivate: turns :qrToken into a Room, 401 otherwise.
 * Empty in the skeleton; the owner adds the methods and their dependencies.
 */
@Injectable()
export class QrTokenGuard {}

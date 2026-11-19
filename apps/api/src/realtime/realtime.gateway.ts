import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { ApiErrorCode, STAFF_NAMESPACE, UserRole } from '@qrest/shared';
import type { Namespace, Socket } from 'socket.io';
import { AuthUser, fromAccessClaims } from '../auth/auth-user';

/** Socket.IO room of every manager and admin connection (components.md 4, D-RT-2). */
export const MANAGERS_ROOM = 'managers';
/** Socket.IO room of the staff of one department (components.md 4). */
export const departmentRoom = (departmentId: string) => `department:${departmentId}`;

/** What the handshake check leaves on the socket. */
interface StaffSocketData {
  user: AuthUser;
  /** Access token expiry in ms since the epoch; the socket is closed then. */
  expiresAt: number;
}

/**
 * RealtimeGateway (WBS 5.4): the Socket.IO namespace `/staff` for staff,
 * managers and admins (components.md 3 and 4, backend-realtime.md).
 *
 * Server to client only (D-RT-4): it registers no message handler, so a client
 * cannot change anything through the socket; every change goes through REST.
 *
 * The handshake check (US-RT-05 5.1) is a namespace middleware, not a check in
 * handleConnection: a refused client gets `connect_error` and is never
 * connected, not even for a moment, and the web app refreshes its token on that
 * error (apps/web/src/staff/realtime.ts). The token is read from the handshake
 * `auth.accessToken` (what the web app sends) and checked exactly as JwtAuthGuard
 * checks an HTTP request: same JwtService (HS256 only), same claim rules
 * (`typ` access, a known role).
 *
 * A socket is closed when its access token expires (at most 15 minutes,
 * D-AUTH-1). The web app reconnects with its current token, so an account that
 * was deactivated meanwhile (its refresh tokens are revoked) stops receiving
 * events within those 15 minutes, as it stops reaching the REST API.
 */
@WebSocketGateway({ namespace: STAFF_NAMESPACE })
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly expiryTimers = new Map<string, NodeJS.Timeout>();

  /** With `namespace` set, Nest injects the Namespace, not the root Server. */
  @WebSocketServer()
  private server?: Namespace;

  constructor(private readonly jwt: JwtService) {}

  afterInit(namespace: Namespace): void {
    namespace.use((socket, next) => {
      this.authenticate(socket)
        .then((data) => {
          socket.data = data;
          next();
        })
        // The message is the API error code, so the client can tell this refusal
        // apart from a network error (D-I18N-3).
        .catch(() => next(new Error(ApiErrorCode.UNAUTHENTICATED)));
    });
  }

  /** Joins the rooms of the caller's role (components.md 2.2). */
  handleConnection(socket: Socket): void {
    const { user, expiresAt } = socket.data as StaffSocketData;
    if (user.role === UserRole.STAFF) {
      // A STAFF account without a department sees an empty queue over REST, and
      // gets no event here either.
      if (user.departmentId) void socket.join(departmentRoom(user.departmentId));
    } else {
      void socket.join(MANAGERS_ROOM);
    }
    const timer = setTimeout(() => socket.disconnect(true), Math.max(0, expiresAt - Date.now()));
    timer.unref();
    this.expiryTimers.set(socket.id, timer);
  }

  handleDisconnect(socket: Socket): void {
    clearTimeout(this.expiryTimers.get(socket.id));
    this.expiryTimers.delete(socket.id);
  }

  /** Sends one event to every socket in any of the rooms; a socket in two of them gets it once. */
  emitToRooms(rooms: string[], event: string, payload: unknown): void {
    if (!this.server) {
      // Only before app.init() has connected the gateway; nobody can be listening yet.
      this.logger.warn(`${event} not sent: the Socket.IO namespace is not ready`);
      return;
    }
    this.server.to(rooms).emit(event, payload);
  }

  private async authenticate(socket: Socket): Promise<StaffSocketData> {
    const auth = socket.handshake.auth as Record<string, unknown> | undefined;
    const token = auth?.accessToken;
    if (typeof token !== 'string' || token.length === 0) throw new Error('no token');
    const claims = await this.jwt.verifyAsync<Record<string, unknown>>(token);
    const user = fromAccessClaims(claims);
    if (!user || typeof claims.exp !== 'number') throw new Error('not an access token');
    return { user, expiresAt: claims.exp * 1000 };
  }
}

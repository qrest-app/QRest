/**
 * Live updates for the staff queue and the manager dashboard (US-RT-01 to 06).
 *
 * Socket.IO namespace /staff with the access token in the handshake `auth`
 * (components.md section 3). Events only announce a change (D-RT-4): the screens
 * read the queue again with GET /staff/requests after every event and after
 * every (re)connect (US-RT-03), so a lost event is never a lost request.
 *
 * With VITE_USE_MOCKS=true the same interface is served by a small fake emitter
 * that the mock API (mock/server.ts) feeds.
 */
import { ApiErrorCode, RealtimeEvent, STAFF_NAMESPACE } from '@qrest/shared';
import { io, type Socket } from 'socket.io-client';
import { refreshAccessToken } from './api';
import { API_URL } from './config';
import { session } from './session';

export interface RealtimePayloads {
  [RealtimeEvent.REQUEST_CREATED]: { request: { id: string } & Record<string, unknown> };
  [RealtimeEvent.REQUEST_UPDATED]: { id: string; status: string; assignedStaffId?: string | null };
  [RealtimeEvent.SLA_BREACHED]: { id: string; roomNumber: string | number; categoryId: string };
}

export type ConnectionState = 'connecting' | 'connected' | 'offline';

export interface Realtime {
  connect(): void;
  disconnect(): void;
  on<E extends RealtimeEvent>(event: E, handler: (payload: RealtimePayloads[E]) => void): () => void;
  /** Called with the new state; `connected` after a reconnect too, which is the moment to catch up. */
  onState(handler: (state: ConnectionState) => void): () => void;
}

type AnyHandler = (payload: never) => void;

/** Handlers and state shared by the real socket and the fake emitter. */
class Hub {
  private handlers = new Map<string, Set<AnyHandler>>();
  private stateHandlers = new Set<(state: ConnectionState) => void>();
  state: ConnectionState = 'offline';

  on(event: string, handler: AnyHandler): () => void {
    const set = this.handlers.get(event) ?? new Set();
    set.add(handler);
    this.handlers.set(event, set);
    return () => set.delete(handler);
  }

  emit(event: string, payload: unknown): void {
    this.handlers.get(event)?.forEach((handler) => (handler as (p: unknown) => void)(payload));
  }

  onState(handler: (state: ConnectionState) => void): () => void {
    this.stateHandlers.add(handler);
    handler(this.state);
    return () => this.stateHandlers.delete(handler);
  }

  setState(state: ConnectionState): void {
    this.state = state;
    this.stateHandlers.forEach((handler) => handler(state));
  }
}

function socketRealtime(): Realtime {
  const hub = new Hub();
  let socket: Socket | null = null;

  return {
    connect() {
      if (socket) return;
      hub.setState('connecting');
      socket = io(`${API_URL}${STAFF_NAMESPACE}`, {
        // A function, so every reconnect sends the current access token.
        auth: (send) => send({ accessToken: session.getAccessToken() }),
        transports: ['websocket'],
      });
      socket.on('connect', () => hub.setState('connected'));
      socket.on('disconnect', () => hub.setState('connecting'));
      socket.on('connect_error', async (error: Error) => {
        hub.setState('offline');
        // A transport error (server down, network, CORS): Socket.IO keeps retrying by itself
        // (socket.active), so nothing to do here. Only a refusal by the handshake stops it; when
        // that refusal is for the token (UNAUTHENTICATED, US-RT-05 5.1), refresh and try once more.
        if (socket?.active || error.message !== ApiErrorCode.UNAUTHENTICATED) return;
        if (await refreshAccessToken()) socket?.connect();
        else session.clear();
      });
      for (const event of Object.values(RealtimeEvent)) {
        socket.on(event, (payload: unknown) => hub.emit(event, payload));
      }
    },
    disconnect() {
      socket?.disconnect();
      socket = null;
      hub.setState('offline');
    },
    on: (event, handler) => hub.on(event, handler as AnyHandler),
    onState: (handler) => hub.onState(handler),
  };
}

/** The fake emitter: mock/server.ts calls `emit` where the API would publish. */
export class FakeRealtime implements Realtime {
  private hub = new Hub();
  private timer: ReturnType<typeof setTimeout> | null = null;

  connect(): void {
    if (this.hub.state !== 'offline') return;
    this.hub.setState('connecting');
    // Like the handshake check of RealtimeGateway (US-RT-05 5.1): no access token, no connection.
    this.timer = setTimeout(() => this.hub.setState(session.getAccessToken() ? 'connected' : 'offline'), 300);
  }

  disconnect(): void {
    if (this.timer) clearTimeout(this.timer);
    this.hub.setState('offline');
  }

  on<E extends RealtimeEvent>(event: E, handler: (payload: RealtimePayloads[E]) => void) {
    return this.hub.on(event, handler as AnyHandler);
  }

  onState(handler: (state: ConnectionState) => void) {
    return this.hub.onState(handler);
  }

  /** Publish an event to the connected screens, as RealtimeService would. */
  emit<E extends RealtimeEvent>(event: E, payload: RealtimePayloads[E]): void {
    if (this.hub.state === 'connected') this.hub.emit(event, payload);
  }

  /** Drop the connection for a moment, to show the catch-up after a reconnect (US-RT-03). */
  simulateReconnect(): void {
    this.hub.setState('connecting');
    setTimeout(() => this.hub.setState('connected'), 1500);
  }
}

// With the mocks off, the fake emitter is not created and not part of the build.
export const realtime: Realtime = import.meta.env.VITE_USE_MOCKS === 'true' ? new FakeRealtime() : socketRealtime();

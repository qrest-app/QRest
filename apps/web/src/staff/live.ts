/**
 * React side of the live updates. Every event and every (re)connect makes the
 * screens read the queue again (D-RT-4, US-RT-03); the event itself is only a hint.
 */
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { RealtimeEvent } from '@qrest/shared';
import { realtime, type ConnectionState, type RealtimePayloads } from './realtime';

export const queueKey = ['queue'] as const;

export function useConnectionState(): ConnectionState {
  const [state, setState] = useState<ConnectionState>('offline');
  useEffect(() => realtime.onState(setState), []);
  return state;
}

/** Refetch the queue after any event and after each (re)connect. */
export function useQueueSync(): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    const refetch = () => void queryClient.invalidateQueries({ queryKey: queueKey });
    const offs = [
      realtime.on(RealtimeEvent.REQUEST_CREATED, refetch),
      realtime.on(RealtimeEvent.REQUEST_UPDATED, refetch),
      realtime.on(RealtimeEvent.SLA_BREACHED, refetch),
      realtime.onState((state) => state === 'connected' && refetch()),
    ];
    return () => offs.forEach((off) => off());
  }, [queryClient]);
}

export function useRealtimeEvent<E extends RealtimeEvent>(
  event: E,
  handler: (payload: RealtimePayloads[E]) => void,
): void {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => realtime.on(event, (payload) => latest.current(payload)), [event]);
}

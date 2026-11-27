/**
 * Mockup 05: the request queue of the staff member's department.
 * GET /staff/requests (open requests, HIGH first, then oldest), claim, release,
 * start, complete, priority change, details with photo. Live: a new request is
 * highlighted and announced in text, with sound and vibration only as an extra
 * (US-A11Y-03); every event and reconnect reads the queue again (US-RT-03).
 */
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RealtimeEvent, RequestStatus } from '@qrest/shared';
import { api } from '../api';
import { useAuth } from '../auth';
import { useI18n } from '../i18n';
import { queueKey, useQueueSync, useRealtimeEvent } from '../live';
import {
  ActionNotice,
  findCategory,
  PrioritySelect,
  RequestCard,
  RequestDetails,
  useActiveCategories,
  useClaimedByText,
  useDepartments,
  useRequestActions,
} from './requests';
import { Shell } from '../Shell';
import type { StaffRequest } from '../types';
import { Alert, Button, Loading, useErrorText } from '../ui';

const SOUND_KEY = 'qrest.staff.sound';

function useSoundSetting(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => {
    try {
      return window.localStorage.getItem(SOUND_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const set = (next: boolean) => {
    setOn(next);
    try {
      window.localStorage.setItem(SOUND_KEY, next ? 'on' : 'off');
    } catch {
      // Not remembered.
    }
  };
  return [on, set];
}

/** A short tone and a buzz; only in addition to the visible notice. */
function signal(): void {
  try {
    const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      const context = new AudioContextClass();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = 880;
      gain.gain.value = 0.08;
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.25);
      oscillator.onended = () => void context.close();
    }
    navigator.vibrate?.(200);
  } catch {
    // Browsers may block sound before the first tap; the text notice still shows.
  }
}

export function QueuePage() {
  const { t, categoryName, departmentName } = useI18n();
  const departments = useDepartments();
  const { user } = useAuth();
  const errorText = useErrorText();
  const queue = useQuery({ queryKey: queueKey, queryFn: api.listQueue, refetchInterval: 60_000 });
  const categories = useActiveCategories();
  const actions = useRequestActions();
  const claimedBy = useClaimedByText();
  const [sound, setSound] = useSoundSetting();
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const [arrival, setArrival] = useState<StaffRequest | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const pendingArrival = useRef<string | null>(null);

  useQueueSync();

  useEffect(() => {
    document.title = `${t('queue.pageTitle')} · QRest`;
  }, [t]);

  useRealtimeEvent(RealtimeEvent.REQUEST_CREATED, ({ request }) => {
    pendingArrival.current = request.id;
    setNewIds((ids) => new Set(ids).add(request.id));
    if (sound) signal();
  });

  // The announcement uses the request as the queue read returns it, after the refetch.
  useEffect(() => {
    const id = pendingArrival.current;
    const found = id ? queue.data?.find((r) => r.id === id) : undefined;
    if (found) {
      setArrival(found);
      pendingArrival.current = null;
    }
  }, [queue.data]);

  const showArrival = () => {
    if (!arrival) return;
    const card = document.getElementById(`request-${arrival.id}`);
    card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card?.focus();
    setArrival(null);
  };

  const requests = queue.data ?? [];
  const mine = requests.filter((r) => r.assignee === user?.username && r.status !== RequestStatus.CREATED);
  const others = requests.filter((r) => !mine.includes(r));
  const departmentLabel = departmentName(user?.departmentId, departments.data);
  const room = (r: StaffRequest) => ({ room: r.roomNumber });

  const priorityControl = (request: StaffRequest) => (
    <PrioritySelect
      request={request}
      disabled={actions.isPending}
      onChange={(priority) =>
        actions.run(() => api.changePriority(request.id, priority), { key: 'queue.done.priority', values: { ...room(request), priority: { key: `priority.${priority}` } } })
      }
    />
  );

  return (
    <Shell
      headerExtra={
        <Button aria-pressed={sound} onClick={() => setSound(!sound)}>
          {sound ? t('queue.soundOn') : t('queue.soundOff')}
        </Button>
      }
    >
      <div aria-live="polite" aria-atomic="true">
        {arrival && (
          <div className="mb-6 flex flex-wrap items-center gap-4 rounded-xl bg-blue-800 px-6 py-4 text-white">
            <p className="flex-1 text-lg">
              <strong className="mr-3 text-xl">{t('queue.newArrived')}</strong>
              {t('queue.roomNumber', room(arrival))} · {categoryName(findCategory(categories.data, arrival.categoryId, arrival.categoryKey))} ·{' '}
              {t('queue.priorityWithLevel', { priority: t(`priority.${arrival.priority}`) })}
            </p>
            <Button onClick={showArrival} className="border-white">
              {t('queue.show')}
            </Button>
          </div>
        )}
      </div>

      <ActionNotice notice={actions.notice} onClose={actions.clearNotice} />

      <div className="grid gap-8 xl:grid-cols-[1fr_26rem]">
        <section aria-labelledby="queue-title">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <h1 id="queue-title" className="rounded-lg bg-gray-900 px-5 py-3 text-xl font-bold text-white">
              {t('queue.title', { department: departmentLabel, count: others.length })}
            </h1>
            <p className="text-gray-700">{t('queue.sortedBy')}</p>
          </div>
          {queue.isPending && <Loading />}
          {queue.isError && <Alert tone="error">{errorText(queue.error)}</Alert>}
          {queue.isSuccess && others.length === 0 && <Alert tone="info">{t('queue.empty')}</Alert>}
          <ol className="space-y-4">
            {others.map((request) => (
              <li key={request.id}>
                <RequestCard
                  request={request}
                  categories={categories.data}
                  isNew={newIds.has(request.id)}
                  onDetails={() => setDetailsId(request.id)}
                  actions={
                    <>
                      {request.status === RequestStatus.CREATED ? (
                        <Button
                          variant="primary"
                          className="w-full"
                          disabled={actions.isPending}
                          onClick={() => {
                            setNewIds((ids) => {
                              const next = new Set(ids);
                              next.delete(request.id);
                              return next;
                            });
                            actions.run(() => api.claim(request.id), { key: 'queue.done.claim', values: room(request) });
                          }}
                        >
                          {t('queue.claim')}
                          <span className="sr-only">: {t('queue.roomNumber', room(request))}</span>
                        </Button>
                      ) : (
                        <p className="rounded-lg bg-gray-100 px-4 py-3 text-gray-800">{claimedBy(request)}</p>
                      )}
                      {priorityControl(request)}
                    </>
                  }
                />
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="mine-title">
          <h2 id="mine-title" className="text-2xl font-bold">
            {t('queue.mineTitle', { count: mine.length })}
          </h2>
          <p className="mb-4 text-gray-700">{t('queue.mineSubtitle')}</p>
          {queue.isSuccess && mine.length === 0 && <Alert tone="info">{t('queue.mineEmpty')}</Alert>}
          <ol className="space-y-4">
            {mine.map((request) => (
              <li key={request.id}>
                <RequestCard
                  compact
                  request={request}
                  categories={categories.data}
                  onDetails={() => setDetailsId(request.id)}
                  actions={
                    request.status === RequestStatus.IN_PROGRESS ? (
                      <Button
                        variant="primary"
                        className="w-full"
                        disabled={actions.isPending}
                        onClick={() => actions.run(() => api.complete(request.id), { key: 'queue.done.complete', values: room(request) })}
                      >
                        {t('queue.complete')}
                        <span className="sr-only">: {t('queue.roomNumber', room(request))}</span>
                      </Button>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        <Button
                          variant="primary"
                          disabled={actions.isPending}
                          onClick={() => actions.run(() => api.start(request.id), { key: 'queue.done.start', values: room(request) })}
                        >
                          {t('queue.start')}
                          <span className="sr-only">: {t('queue.roomNumber', room(request))}</span>
                        </Button>
                        <Button
                          disabled={actions.isPending}
                          onClick={() => actions.run(() => api.release(request.id), { key: 'queue.done.release', values: room(request) })}
                        >
                          {t('queue.release')}
                          <span className="sr-only">: {t('queue.roomNumber', room(request))}</span>
                        </Button>
                      </div>
                    )
                  }
                />
              </li>
            ))}
          </ol>
          <div className="mt-6 space-y-1 text-gray-700">
            <p>{t('queue.noteText')}</p>
            <p>{t('queue.noteNew')}</p>
            <p>{t('queue.noteRelease')}</p>
          </div>
        </section>
      </div>

      {detailsId && <RequestDetails id={detailsId} categories={categories.data} onClose={() => setDetailsId(null)} />}
    </Shell>
  );
}

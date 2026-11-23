/**
 * Pieces shared by the staff queue (mockup 05) and the manager's live queue:
 * the request card, the request details with the photo, and the action runner
 * that turns a 409 into "someone else was faster" and reads the queue again.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RequestPriority, RequestStatus } from '@qrest/shared';
import { api } from '../api';
import { ApiError } from '../errors';
import { useI18n } from '../i18n';
import { queueKey } from '../live';
import type { Category, Department, StaffRequest } from '../types';
import { Alert, Button, Field, Loading, PriorityBadge, Select, StatusBadge, Tag, useErrorText } from '../ui';

/** GET /categories?lang=: read again when the language changes, so the names follow it. */
export function useActiveCategories() {
  const { lang } = useI18n();
  return useQuery({ queryKey: ['categories', 'active', lang], queryFn: () => api.listActiveCategories(lang), staleTime: 60_000 });
}

/** The category of a request: by its id, else by the readable name the API sends next to it (Category.nameEN). */
export function findCategory(categories: Category[] | undefined, id: string | null, nameEn?: string | null): Category | undefined {
  return categories?.find((c) => (id && c.id === id) || (nameEn && c.nameEn === nameEn));
}

/** "Claimed by X" with the time of the last assignment when the API sends it (assignedAt). */
export function useClaimedByText(): (request: StaffRequest) => string {
  const { t, time } = useI18n();
  return (request) =>
    request.assignedAt
      ? t('queue.claimedByAt', { name: request.assignee ?? '—', time: time(request.assignedAt) })
      : t('queue.claimedBy', { name: request.assignee ?? '—' });
}

/** GET /departments: names for the department ids the API sends (any logged-in role). */
export function useDepartments(enabled = true) {
  return useQuery({ queryKey: ['departments'], queryFn: api.listDepartments, staleTime: 5 * 60_000, retry: false, enabled });
}

/** The current time, updated every 30 seconds, for "6 min ago" and "over target". */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export function minutesSince(iso: string, now: number): number {
  return Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
}

export function overTargetMinutes(request: StaffRequest, now: number): number {
  return minutesSince(request.createdAt, now) - request.targetMinutes;
}

/**
 * "Suggested category differs" (US-AI-02 2.2): shown to managers, for a request
 * they can still correct (CREATED, D-AI-5). The API's flag decides; the ids are
 * compared only when it sends none.
 */
export function suggestionDiffers(request: StaffRequest): boolean {
  if (request.status !== RequestStatus.CREATED) return false;
  if (request.suggestedCategoryDiffers) return true;
  const suggested = request.suggestion?.categoryId;
  return !!suggested && suggested !== request.categoryId;
}

export type Action = 'claim' | 'release' | 'start' | 'complete' | 'cancel';

/**
 * Runs a change and reads the queue again. A 409 means another person was
 * faster (US-LC-02 2.3) or the request moved on: the queue is refreshed and the
 * user is told so. Every outcome is announced in text.
 */
export function useRequestActions() {
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const errorText = useErrorText();
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);

  const mutation = useMutation({
    mutationFn: async (input: { run: () => Promise<StaffRequest>; done: string }) => {
      const result = await input.run();
      return { result, done: input.done };
    },
    onSuccess: ({ done }) => setNotice({ tone: 'success', text: done }),
    onError: (error) =>
      setNotice({
        tone: 'error',
        text: error instanceof ApiError && error.status === 409 ? t('queue.conflict') : errorText(error),
      }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queueKey });
      void queryClient.invalidateQueries({ queryKey: ['request'] });
    },
  });

  return {
    notice,
    clearNotice: () => setNotice(null),
    pendingId: mutation.isPending ? mutation.variables?.done : undefined,
    isPending: mutation.isPending,
    run: (run: () => Promise<StaffRequest>, done: string) => mutation.mutate({ run, done }),
  };
}

/** Polite live region for the outcome of the last action. */
export function ActionNotice({ notice, onClose }: { notice: { tone: 'error' | 'success'; text: string } | null; onClose: () => void }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  // The button that was pressed may be gone (the request moved or left the list):
  // then the keyboard user continues from the outcome, not from the top of the page.
  useEffect(() => {
    if (notice && (!document.activeElement || document.activeElement === document.body)) box.current?.focus();
  }, [notice]);
  if (!notice) return <div role="status" className="sr-only" />;
  return (
    <div ref={box} tabIndex={-1} className="mb-4 flex items-start gap-3">
      <div className="flex-1">
        <Alert tone={notice.tone}>{notice.text}</Alert>
      </div>
      <Button onClick={onClose}>{t('common.close')}</Button>
    </div>
  );
}

export function PrioritySelect({
  request,
  onChange,
  disabled,
}: {
  request: StaffRequest;
  onChange: (priority: RequestPriority) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  return (
    <Field label={t('queue.priority')} className="flex items-center gap-3 [&>label]:mb-0">
      {(props) => (
        <Select
          {...props}
          value={request.priority}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value as RequestPriority)}
          className="max-w-44"
        >
          {Object.values(RequestPriority)
            .slice()
            .reverse()
            .map((priority) => (
              <option key={priority} value={priority}>
                {t(`priority.${priority}`)}
              </option>
            ))}
        </Select>
      )}
    </Field>
  );
}

interface CardProps {
  request: StaffRequest;
  categories: Category[] | undefined;
  departments?: Department[];
  isNew?: boolean;
  showDepartment?: boolean;
  /** Managers and admins see "suggested category differs" (US-AI-02 2.2). */
  showSuggestionFlag?: boolean;
  actions: ReactNode;
  onDetails: () => void;
  compact?: boolean;
}

export function RequestCard({ request, categories, departments, isNew, showDepartment, showSuggestionFlag, actions, onDetails, compact }: CardProps) {
  const { t, time, categoryName, departmentName } = useI18n();
  const now = useNow();
  const age = minutesSince(request.createdAt, now);
  const over = overTargetMinutes(request, now);
  const breached = request.slaBreached || over > 0;
  const category = findCategory(categories, request.categoryId, request.categoryKey);
  const suggested = findCategory(categories, request.suggestion?.categoryId ?? null, request.suggestion?.categoryKey);
  const headingId = `request-${request.id}-heading`;

  return (
    <article
      id={`request-${request.id}`}
      aria-labelledby={headingId}
      tabIndex={-1}
      className={`rounded-xl border bg-white p-5 shadow-sm ${
        isNew ? 'border-2 border-blue-700 ring-2 ring-blue-200' : breached ? 'border-gray-200 border-l-8 border-l-amber-500' : 'border-gray-200'
      }`}
    >
      <div className={`flex flex-col gap-4 ${compact ? '' : 'md:flex-row'}`}>
        {!compact && (
          <p className="w-24 shrink-0 text-gray-700">
            {t('queue.room')}
            <span className="block text-4xl font-extrabold text-gray-900">{request.roomNumber}</span>
          </p>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-2">
            <PriorityBadge priority={request.priority} />
            <StatusBadge status={request.status} />
            {breached && (
              <Tag tone="warning">
                <span aria-hidden="true">⚠</span>
                {over > 0 ? t('queue.overTargetBy', { minutes: over }) : t('queue.overTarget')}
              </Tag>
            )}
            {isNew && <Tag tone="success">{t('queue.new')}</Tag>}
            {showSuggestionFlag && suggestionDiffers(request) && <Tag tone="info">{t('queue.suggestionDiffers')}</Tag>}
          </div>
          <h3 id={headingId} className="mt-2 text-xl font-semibold break-words text-gray-900">
            {compact && (
              <>
                {t('queue.roomNumber', { room: request.roomNumber })}
                <span aria-hidden="true"> · </span>
              </>
            )}
            {/* As the guest wrote it, never translated (US-I18N-03, D-I18N-2). */}
            <span dir="auto">{request.description}</span>
          </h3>
          <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-gray-700">
            <div className="flex gap-1">
              <dt>{t('queue.created')}</dt>
              <dd className="font-semibold text-gray-900">
                {age < 1 ? t('queue.justNow') : t('queue.minutesAgo', { minutes: age })} ({time(request.createdAt)})
              </dd>
            </div>
            {request.assignedAt && request.status !== RequestStatus.CREATED && (
              <div className="flex gap-1">
                <dt>{t('queue.claimed')}</dt>
                <dd className="font-semibold text-gray-900">{time(request.assignedAt)}</dd>
              </div>
            )}
            {request.startedAt && (
              <div className="flex gap-1">
                <dt>{t('queue.started')}</dt>
                <dd className="font-semibold text-gray-900">{time(request.startedAt)}</dd>
              </div>
            )}
            <div className="flex gap-1">
              <dt>{t('queue.target')}</dt>
              <dd className="font-semibold text-gray-900">{t('common.minutes', { minutes: request.targetMinutes })}</dd>
            </div>
          </dl>
          {!compact && (
            <dl className="mt-1 flex flex-wrap gap-x-6 gap-y-1 text-gray-700">
              <div className="flex gap-1">
                <dt>{t('queue.category')}</dt>
                <dd className="font-semibold text-gray-900">{categoryName(category)}</dd>
              </div>
              {showDepartment && (
                <div className="flex gap-1">
                  <dt>{t('queue.department')}</dt>
                  <dd className="font-semibold text-gray-900">{departmentName(request.departmentId, departments)}</dd>
                </div>
              )}
              {request.suggestion && (request.suggestion.categoryId || request.suggestion.assignee) && (
                <div className="flex flex-wrap gap-1">
                  <dt>{t('queue.aiSuggests')}</dt>
                  <dd className="font-semibold text-gray-900">
                    {suggested ? categoryName(suggested) : ''}
                    {request.suggestion.assignee && (
                      <span className="font-normal">
                        {suggested ? ', ' : ''}
                        {t('queue.suggestedAssignee')} <strong>{request.suggestion.assignee}</strong>
                      </span>
                    )}
                  </dd>
                </div>
              )}
            </dl>
          )}
          <Button variant="ghost" className="mt-2 -ml-4" onClick={onDetails}>
            {request.hasPhoto ? t('queue.detailsAndPhoto') : t('queue.details')}
            <span className="sr-only">: {t('queue.roomNumber', { room: request.roomNumber })}</span>
          </Button>
        </div>
        <div className={`flex shrink-0 flex-col gap-3 ${compact ? '' : 'md:w-80'}`}>{actions}</div>
      </div>
    </article>
  );
}

function Photo({ id }: { id: string }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const photo = useQuery({ queryKey: ['request', id, 'photo'], queryFn: () => api.getRequestPhoto(id), staleTime: Infinity });
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!photo.data) return;
    const objectUrl = URL.createObjectURL(photo.data);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photo.data]);
  if (photo.isError) return <Alert tone="error">{errorText(photo.error)}</Alert>;
  if (!url) return <Loading />;
  return <img src={url} alt={t('details.photoAlt')} className="max-h-96 w-auto rounded-lg border border-gray-200" />;
}

/** GET /requests/:id in a modal dialog, with the SLA breach flag and the photo (mockup 05, "View photo"). */
export function RequestDetails({ id, onClose, categories }: { id: string; onClose: () => void; categories: Category[] | undefined }) {
  const { t, dateTime, categoryName, number } = useI18n();
  const errorText = useErrorText();
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useQuery({ queryKey: ['request', id], queryFn: () => api.getRequest(id) });

  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    // No close() on cleanup: closing fires onClose, which in React's development
    // double-run of effects would unmount the dialog right after opening it.
    // Removing the element from the page ends the modal state anyway.
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
    // The title takes the focus, so a key press that opened the dialog does not act inside it.
    title.current?.focus();
  }, []);

  const data = request.data;
  const rows: Array<[string, ReactNode]> = data
    ? [
        [t('queue.room'), data.roomNumber],
        [t('queue.statusLabel'), t(`status.${data.status}`)],
        [t('queue.priorityLabel'), t(`priority.${data.priority}`)],
        [t('queue.category'), categoryName(findCategory(categories, data.categoryId, data.categoryKey))],
        [t('queue.owner'), data.assignee ?? t('details.noOwner')],
        [t('queue.created'), dateTime(data.createdAt)],
        [t('details.firstClaim'), data.firstAssignedAt ? dateTime(data.firstAssignedAt) : '—'],
        [t('queue.started'), data.startedAt ? dateTime(data.startedAt) : '—'],
        [t('details.completed'), data.completedAt ? dateTime(data.completedAt) : '—'],
        [t('queue.target'), t('common.minutes', { minutes: data.targetMinutes })],
        [t('details.sla'), data.slaBreached ? t('details.slaBreached') : t('details.slaOk')],
        ...(data.metrics?.firstResponseMs != null
          ? [[t('details.firstResponse'), t('common.minutes', { minutes: number(data.metrics.firstResponseMs / 60_000, 1) })] as [string, ReactNode]]
          : []),
        // D-I18N-2: staff see the suggested category and priority next to the original text.
        ...(data.suggestion
          ? [
              [
                t('details.aiSuggestion'),
                [
                  data.suggestion.categoryId || data.suggestion.categoryKey
                    ? categoryName(findCategory(categories, data.suggestion.categoryId, data.suggestion.categoryKey))
                    : null,
                  data.suggestion.priority ? t('queue.priorityWithLevel', { priority: t(`priority.${data.suggestion.priority}`) }) : null,
                  data.suggestion.assignee ? `${t('queue.suggestedAssignee')} ${data.suggestion.assignee}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || '—',
              ] as [string, ReactNode],
            ]
          : []),
      ]
    : [];

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="details-title"
      className="m-auto w-full max-w-2xl rounded-xl p-0 backdrop:bg-gray-900/50"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id="details-title" ref={title} tabIndex={-1} className="text-2xl font-bold">
            {data ? t('details.title', { room: data.roomNumber }) : t('details.titleLoading')}
          </h2>
          <Button onClick={() => dialog.current?.close()}>{t('common.close')}</Button>
        </div>
        {request.isPending && <Loading />}
        {request.isError && <Alert tone="error">{errorText(request.error)}</Alert>}
        {data && (
          <>
            <h3 className="mt-4 text-sm font-semibold text-gray-700 uppercase">{t('details.description')}</h3>
            <p dir="auto" className="mt-1 text-xl break-words">
              {data.description}
            </p>
            <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
              {rows.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-gray-700">{label}</dt>
                  <dd className="font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            {data.hasPhoto && (
              <div className="mt-5">
                <h3 className="mb-2 text-sm font-semibold text-gray-700 uppercase">{t('details.photo')}</h3>
                <Photo id={data.id} />
              </div>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}

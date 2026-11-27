/**
 * Mockup 06: the manager dashboard (US-DASH-01 to 06), live SLA alerts
 * (US-RT-06) and the checks a manager acts on (US-AI-02 2.2/2.3, US-LC-05/07).
 * An average with nothing to measure arrives as "no data" and is shown as a
 * sentence, never as 0 (D-DASH-2). All times are hotel time (D-DASH-3).
 */
import { useEffect, useId, useState, type FormEvent } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { RealtimeEvent, type DashboardAverage } from '@qrest/shared';
import { api } from '../api';
import { HOTEL_TIME_ZONE } from '../config';
import { DATE_INPUT_FORMAT, parseDateInput, useI18n } from '../i18n';
import { useMessageText, type Message } from '../notice';
import { queueKey, useQueueSync, useRealtimeEvent } from '../live';
import { ManagerActions, useStaffCandidates } from '../queue/manager-tools';
import { ActionNotice, findCategory, minutesSince, suggestionDiffers, useActiveCategories, useDepartments, useNow, useRequestActions } from '../queue/requests';
import { Shell } from '../Shell';
import type { Category, DashboardFilter, DashboardMetrics, StaffRequest } from '../types';
import { Alert, Button, Card, Field, Loading, PageTitle, Select, TableScroll, TextInput, useErrorText } from '../ui';

function StatTile({ title, value, unit, note }: { title: string; value: string; unit?: string; note: string }) {
  return (
    <Card>
      <h2 className="font-semibold text-gray-800">{title}</h2>
      <p className="mt-3">
        <span className="text-4xl font-bold text-gray-900">{value}</span>
        {unit && <span className="ml-1 text-xl text-gray-700">{unit}</span>}
      </p>
      <p className="mt-2 text-gray-700">{note}</p>
    </Card>
  );
}

const isNumber = (value: DashboardAverage): value is number => typeof value === 'number';

function Tiles({ metrics }: { metrics: DashboardMetrics }) {
  const { t, average, number } = useI18n();
  const count = (n: number | undefined, key: string) => {
    if (n === undefined) return t(key);
    const requests = t('dashboard.requestsCount', { count: n });
    return `${t(key)} · ${requests}`;
  };
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatTile
        title={t('dashboard.firstResponse')}
        value={average(metrics.firstResponseMinutes)}
        unit={isNumber(metrics.firstResponseMinutes) ? t('common.minShort') : undefined}
        note={count(metrics.firstResponseCount, 'dashboard.firstResponseNote')}
      />
      <StatTile
        title={t('dashboard.resolution')}
        value={average(metrics.resolutionMinutes)}
        unit={isNumber(metrics.resolutionMinutes) ? t('common.minShort') : undefined}
        note={count(metrics.resolutionCount, 'dashboard.resolutionNote')}
      />
      <StatTile
        title={t('dashboard.satisfaction')}
        value={average(metrics.satisfaction.average)}
        unit={isNumber(metrics.satisfaction.average) ? '/ 5' : undefined}
        note={t('dashboard.ratingsCount', { count: metrics.satisfaction.count })}
      />
      <StatTile
        title={t('dashboard.slaRate')}
        value={isNumber(metrics.sla.breachRatePercent) ? `${number(metrics.sla.breachRatePercent)} %` : t('common.noData')}
        unit={metrics.sla.total ? t('dashboard.slaOf', { breached: metrics.sla.breached, total: metrics.sla.total }) : undefined}
        note={t('dashboard.slaNote')}
      />
    </div>
  );
}

/**
 * Label of a category in the distribution. The API keys it by the category's
 * English name (Category.nameEN), so the English list gives the id and the list
 * of the chosen language gives the name to show.
 */
function useKeyLabel(categories: Category[] | undefined) {
  const { categoryName } = useI18n();
  const english = useQuery({ queryKey: ['categories', 'active', 'en'], queryFn: () => api.listActiveCategories('en'), staleTime: 60_000 });
  return (key: string) => {
    const id = categories?.some((c) => c.id === key) ? key : english.data?.find((c) => c.nameEn === key)?.id;
    const category = id ? categories?.find((c) => c.id === id) : undefined;
    if (category) return categoryName(category);
    // Not among the active categories (an inactive one): the key itself is its English name.
    return key;
  };
}

function CategoryBars({ metrics, categories }: { metrics: DashboardMetrics; categories: Category[] | undefined }) {
  const { t, number } = useI18n();
  const label = useKeyLabel(categories);
  const entries = Object.entries(metrics.categoryDistribution).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map(([, value]) => value));
  const total = entries.reduce((sum, [, value]) => sum + value, 0);
  return (
    <Card labelledBy="by-category">
      <h2 id="by-category" className="text-xl font-bold">
        {t('dashboard.byCategory')}
      </h2>
      <p className="mb-4 text-gray-700">{t('dashboard.byCategoryNote', { count: total })}</p>
      {entries.length === 0 ? (
        <p className="text-gray-700">{t('dashboard.nothingInRange')}</p>
      ) : (
        <table className="w-full">
          <caption className="sr-only">{t('dashboard.byCategory')}</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">{t('queue.category')}</th>
              <th scope="col">{t('dashboard.requests')}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map(([key, value]) => (
              <tr key={key} title={`${label(key)}: ${number(value)}`}>
                <th scope="row" className="w-36 py-2 pr-3 text-left font-normal text-gray-900">
                  {label(key)}
                </th>
                <td className="py-2">
                  <div aria-hidden="true" className="h-5 rounded-r bg-blue-600" style={{ width: `${Math.max(2, (value / max) * 100)}%` }} />
                </td>
                <td className="w-12 py-2 pl-3 text-right font-semibold tabular-nums">{number(value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

function PeakHours({ metrics }: { metrics: DashboardMetrics }) {
  const { t, number } = useI18n();
  const titleId = useId();
  const [hover, setHover] = useState<number | null>(null);
  const values = Array.from({ length: 24 }, (_, hour) => Number(metrics.peakHours[String(hour)] ?? 0));
  const max = Math.max(...values);
  const peak = max > 0 ? values.indexOf(max) : -1;
  // Whole-number grid lines: 0, half and top, with top a multiple of 10.
  const top = Math.max(10, Math.ceil(max / 10) * 10);
  const width = 420;
  const height = 220;
  const left = 30;
  const bottom = 26;
  const plotHeight = height - bottom - 24;
  const slot = (width - left) / 24;
  const bar = slot - 4;
  const y = (value: number) => 24 + plotHeight - (value / top) * plotHeight;
  const hourLabel = (hour: number) => `${String(hour).padStart(2, '0')}:00`;
  const shown = hover ?? peak;

  return (
    <Card labelledBy={titleId}>
      <h2 id={titleId} className="text-xl font-bold">
        {t('dashboard.peakHours')}
      </h2>
      <p className="text-gray-700">{t('dashboard.peakHoursNote')}</p>
      <p className="mt-1 min-h-6 font-semibold text-gray-900" aria-live="polite">
        {shown >= 0 && values[shown] > 0
          ? t(hover === null ? 'dashboard.peakAt' : 'dashboard.hourValue', { hour: hourLabel(shown), count: number(values[shown]) })
          : ''}
      </p>
      <svg viewBox={`0 0 ${width} ${height}`} className="mt-2 w-full" role="img" aria-label={peak >= 0 ? t('dashboard.peakAt', { hour: hourLabel(peak), count: number(max) }) : t('dashboard.nothingInRange')} onMouseLeave={() => setHover(null)}>
        {[0, top / 2, top].map((tick) => (
          <g key={tick}>
            <line x1={left} x2={width} y1={y(tick)} y2={y(tick)} stroke="#e5e7eb" strokeWidth={1} />
            <text x={left - 6} y={y(tick) + 4} textAnchor="end" fontSize="14" fill="#4b5563">
              {tick}
            </text>
          </g>
        ))}
        {values.map((value, hour) => {
          const x = left + hour * slot + 2;
          const h = Math.max(0, y(0) - y(value));
          return (
            <g key={hour} onMouseEnter={() => setHover(hour)}>
              {/* Hit area larger than the bar. */}
              <rect x={x - 2} y={24} width={slot} height={plotHeight} fill="transparent" />
              {value > 0 && (
                <path
                  d={`M${x},${y(0)} v${-(h - Math.min(4, h))} q0,${-Math.min(4, h)} ${Math.min(4, bar / 2)},${-Math.min(4, h)} h${bar - 2 * Math.min(4, bar / 2)} q${Math.min(4, bar / 2)},0 ${Math.min(4, bar / 2)},${Math.min(4, h)} v${h - Math.min(4, h)} z`}
                  fill={hour === shown ? '#1e3a8a' : '#2563eb'}
                />
              )}
              {hour % 3 === 0 && (
                <text x={x + bar / 2} y={height - 8} textAnchor="middle" fontSize="14" fill="#4b5563">
                  {hour}
                </text>
              )}
            </g>
          );
        })}
        <line x1={left} x2={width} y1={y(0)} y2={y(0)} stroke="#9ca3af" strokeWidth={1} />
      </svg>
      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold text-blue-800">{t('dashboard.showTable')}</summary>
        <table className="mt-2 w-full text-left">
          <caption className="sr-only">{t('dashboard.peakHours')}</caption>
          <thead>
            <tr className="border-b border-gray-200">
              <th scope="col" className="py-1">{t('dashboard.hour')}</th>
              <th scope="col" className="py-1 text-right">{t('dashboard.requests')}</th>
            </tr>
          </thead>
          <tbody>
            {values.map((value, hour) => (
              <tr key={hour} className="border-b border-gray-100">
                <th scope="row" className="py-1 font-normal">{hourLabel(hour)}</th>
                <td className="py-1 text-right tabular-nums">{number(value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Card>
  );
}

function NeedsAttention({ alerts, categories }: { alerts: string[]; categories: Category[] | undefined }) {
  const { t, categoryName } = useI18n();
  const errorText = useErrorText();
  const now = useNow();
  const queue = useQuery({ queryKey: queueKey, queryFn: api.listQueue, refetchInterval: 60_000 });
  const actions = useRequestActions();
  const open = queue.data ?? [];
  const rank = (id: string) => (alerts.includes(id) ? alerts.indexOf(id) : alerts.length);
  const breached = open
    .filter((r) => r.slaBreached || alerts.includes(r.id) || minutesSince(r.createdAt, now) > r.targetMinutes)
    // Live alerts first, newest on top; then the other late requests, oldest first.
    .sort((a, b) => rank(a.id) - rank(b.id) || a.createdAt.localeCompare(b.createdAt));
  const differs = open.filter((r) => suggestionDiffers(r) && !breached.includes(r));
  const items: Array<{ request: StaffRequest; kind: 'sla' | 'category' }> = [
    ...breached.map((request) => ({ request, kind: 'sla' as const })),
    ...differs.map((request) => ({ request, kind: 'category' as const })),
  ];

  return (
    <Card labelledBy="attention-title">
      <h2 id="attention-title" className="text-xl font-bold">
        {t('dashboard.attention')}
      </h2>
      <p className="mb-4 text-gray-700">{t('dashboard.attentionNote')}</p>
      <ActionNotice notice={actions.notice} onClose={actions.clearNotice} />
      {queue.isError && <Alert tone="error">{errorText(queue.error)}</Alert>}
      {queue.isSuccess && items.length === 0 && <p className="text-gray-700">{t('dashboard.attentionEmpty')}</p>}
      <ul className="space-y-3" aria-live="polite">
        {items.slice(0, 8).map(({ request, kind }) => {
          const category = categoryName(findCategory(categories, request.categoryId, request.categoryKey));
          const suggested = categoryName(findCategory(categories, request.suggestion?.categoryId ?? null, request.suggestion?.categoryKey));
          return (
            <li
              key={request.id}
              className={`rounded-lg border p-4 ${kind === 'sla' ? 'border-gray-200 border-l-8 border-l-amber-500' : 'border-gray-200'}`}
            >
              <h3 className="font-bold">
                {kind === 'sla' ? (
                  <>
                    <span aria-hidden="true">⚠ </span>
                    {t('dashboard.slaAlert', { room: request.roomNumber, category })}
                  </>
                ) : (
                  t('dashboard.categoryDiffers', { room: request.roomNumber })
                )}
              </h3>
              <p className="mt-1 text-gray-700">
                {kind === 'sla'
                  ? t('dashboard.slaAlertDetail', {
                      status: t(`status.${request.status}`),
                      age: minutesSince(request.createdAt, now),
                      target: request.targetMinutes,
                      owner: request.assignee ? t('dashboard.ownerName', { name: request.assignee }) : t('dashboard.noOwnerYet'),
                    })
                  : t('dashboard.categoryDiffersDetail', { category, suggested })}
              </p>
              <p dir="auto" className="mt-1 text-gray-900">
                “{request.description}”
              </p>
              <div className="mt-3">
                <ManagerActions request={request} categories={categories} actions={actions} layout="row" />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function StaffTable({ filter, departments }: { filter: DashboardFilter; departments: ReturnType<typeof useDepartments>['data'] }) {
  const { t, average, number, departmentName } = useI18n();
  const errorText = useErrorText();
  const rows = useQuery({
    queryKey: ['dashboard', 'staff', filter],
    queryFn: () => api.getStaffPerformance(filter),
    placeholderData: keepPreviousData,
  });
  return (
    <Card labelledBy="staff-title" className="mt-6">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="staff-title" className="text-xl font-bold">
          {t('dashboard.staffPerformance')}
        </h2>
        <p className="text-gray-700">{t('dashboard.staffNote')}</p>
      </div>
      {rows.isPending && <Loading />}
      {rows.isError && <Alert tone="error">{errorText(rows.error)}</Alert>}
      {rows.data && (
        <TableScroll labelledBy="staff-title">
          <table className="w-full min-w-[40rem] text-left">
            <thead>
              <tr className="border-b border-gray-200 text-sm tracking-wide text-gray-700 uppercase">
                <th scope="col" className="py-3 pr-4">{t('dashboard.colStaff')}</th>
                <th scope="col" className="py-3 pr-4">{t('dashboard.colDepartment')}</th>
                <th scope="col" className="py-3 pr-4 text-right">{t('dashboard.colCompleted')}</th>
                <th scope="col" className="py-3 pr-4 text-right">{t('dashboard.colClaimToDone')}</th>
                <th scope="col" className="py-3 pr-4 text-right">{t('dashboard.colRating')}</th>
                <th scope="col" className="py-3 text-right">{t('dashboard.colOpenNow')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.data.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-4 text-gray-700">{t('dashboard.nothingInRange')}</td>
                </tr>
              )}
              {rows.data.map((row) => (
                <tr key={row.id ?? row.username} className="border-b border-gray-100">
                  <th scope="row" className="py-3 pr-4 font-semibold">{row.username}</th>
                  <td className="py-3 pr-4">{departmentName(row.departmentId, departments)}</td>
                  <td className="py-3 pr-4 text-right tabular-nums">{number(row.completed)}</td>
                  <td className="py-3 pr-4 text-right tabular-nums">
                    {isNumber(row.avgClaimToDoneMinutes) ? t('common.minutes', { minutes: number(row.avgClaimToDoneMinutes) }) : t('common.noData')}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums">
                    {average(row.avgRating)}
                    {isNumber(row.avgRating) && row.ratingCount !== undefined ? ` (${number(row.ratingCount)})` : ''}
                  </td>
                  <td className="py-3 text-right tabular-nums">{row.openNow === undefined ? '—' : number(row.openNow)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      )}
    </Card>
  );
}

export function DashboardPage() {
  const { t, day, categoryName, dateInputFormat, formatDateInput } = useI18n();
  const errorText = useErrorText();
  const categories = useActiveCategories();
  const departments = useDepartments();
  const staff = useStaffCandidates();
  const [draft, setDraft] = useState<DashboardFilter>({});
  const [fromText, setFromText] = useState('');
  const [toText, setToText] = useState('');
  const [filter, setFilter] = useState<DashboardFilter>({});
  const [dateErrors, setDateErrors] = useState<{ from?: Message; to?: Message }>({});
  const messageText = useMessageText();

  // A date typed in one language is shown in the other's form after a switch (US-I18N-04).
  useEffect(() => {
    const reformat = (text: string) => {
      const iso = parseDateInput(text);
      return iso ? formatDateInput(iso) : text;
    };
    setFromText(reformat);
    setToText(reformat);
  }, [formatDateInput]);
  const [alerts, setAlerts] = useState<string[]>([]);

  useQueueSync();
  useRealtimeEvent(RealtimeEvent.SLA_BREACHED, ({ id }) => setAlerts((list) => [id, ...list.filter((x) => x !== id)]));

  useEffect(() => {
    document.title = `${t('nav.dashboard')} · QRest`;
  }, [t]);

  const metrics = useQuery({
    queryKey: ['dashboard', 'metrics', filter],
    queryFn: () => api.getMetrics(filter),
    placeholderData: keepPreviousData,
  });

  const apply = (event: FormEvent) => {
    event.preventDefault();
    const from = fromText.trim() ? parseDateInput(fromText) : '';
    const to = toText.trim() ? parseDateInput(toText) : '';
    const errors: { from?: Message; to?: Message } = {};
    if (from === null) errors.from = { key: 'dashboard.dateError', values: { format: DATE_INPUT_FORMAT } };
    if (to === null) errors.to = { key: 'dashboard.dateError', values: { format: DATE_INPUT_FORMAT } };
    if (from && to && to < from) errors.to = { key: 'dashboard.rangeError' };
    setDateErrors(errors);
    if (errors.from || errors.to) {
      setTimeout(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus());
      return;
    }
    setFilter({ ...draft, from: from || undefined, to: to || undefined });
  };

  const reset = () => {
    setDraft({});
    setFromText('');
    setToText('');
    setFilter({});
    setDateErrors({});
  };

  const applied = metrics.data?.appliedFilters;
  const rangeText = applied?.from && applied?.to ? `${day(applied.from)} – ${day(applied.to)}` : t('dashboard.last7Days');

  return (
    <Shell>
      <PageTitle title={t('nav.dashboard')} subtitle={t('dashboard.timeNote', { zone: HOTEL_TIME_ZONE })} />

      <Card className="mb-6">
        <form onSubmit={apply} noValidate className="flex flex-wrap items-start gap-4" aria-label={t('dashboard.filters')}>
          <Field label={t('dashboard.from')} hint={dateInputFormat} error={dateErrors.from && messageText(dateErrors.from)} className="w-48">
            {(props) => (
              <TextInput {...props} inputMode="numeric" autoComplete="off" value={fromText} onChange={(e) => setFromText(e.target.value)} />
            )}
          </Field>
          <Field label={t('dashboard.to')} hint={dateInputFormat} error={dateErrors.to && messageText(dateErrors.to)} className="w-48">
            {(props) => (
              <TextInput {...props} inputMode="numeric" autoComplete="off" value={toText} onChange={(e) => setToText(e.target.value)} />
            )}
          </Field>
          <Field label={t('queue.category')} className="w-56">
            {(props) => (
              <Select {...props} value={draft.categoryId ?? ''} onChange={(e) => setDraft({ ...draft, categoryId: e.target.value })}>
                <option value="">{t('dashboard.allCategories')}</option>
                {(categories.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {categoryName(c)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={t('dashboard.staffMember')} className="w-56">
            {(props) => (
              <Select {...props} value={draft.staffId ?? ''} onChange={(e) => setDraft({ ...draft, staffId: e.target.value })}>
                <option value="">{t('dashboard.allStaff')}</option>
                {(staff.data ?? []).filter((row) => row.id).map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.username}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div className="flex flex-wrap gap-4 sm:pt-6">
            <Button type="submit" variant="primary">
              {t('dashboard.apply')}
            </Button>
            <Button onClick={reset}>{t('dashboard.reset')}</Button>
          </div>
        </form>
        <p className="mt-3 text-gray-700" role="status">
          {t('dashboard.showing', { range: rangeText })}
          {metrics.data && <> · {t('dashboard.totalRequests', { count: metrics.data.totalRequests })}</>}
        </p>
      </Card>

      {metrics.isPending && <Loading />}
      {metrics.isError && <Alert tone="error">{errorText(metrics.error)}</Alert>}
      {metrics.data && (
        <>
          <Tiles metrics={metrics.data} />
          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <CategoryBars metrics={metrics.data} categories={categories.data} />
            <PeakHours metrics={metrics.data} />
            <NeedsAttention alerts={alerts} categories={categories.data} />
          </div>
        </>
      )}
      <StaffTable filter={filter} departments={departments.data} />
    </Shell>
  );
}

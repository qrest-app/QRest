/**
 * The live queue of every department for managers and admins (US-RT-01 1.3):
 * the same GET /staff/requests, with reassign, cancel, category correction and
 * priority change. Claim, start and complete stay with the staff (components.md 5.3).
 */
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { useI18n } from '../i18n';
import { queueKey, useQueueSync } from '../live';
import { ManagerActions } from './manager-tools';
import {
  ActionNotice,
  PrioritySelect,
  RequestCard,
  RequestDetails,
  useActiveCategories,
  useClaimedByText,
  useDepartments,
  useRequestActions,
} from './requests';
import { Shell } from '../Shell';
import { Alert, Field, Loading, PageTitle, Select, useErrorText } from '../ui';

export function ManagerQueuePage() {
  const { t, departmentName } = useI18n();
  const errorText = useErrorText();
  const queue = useQuery({ queryKey: queueKey, queryFn: api.listQueue, refetchInterval: 60_000 });
  const categories = useActiveCategories();
  const departments = useDepartments();
  const actions = useRequestActions();
  const claimedBy = useClaimedByText();
  const [department, setDepartment] = useState('');
  const [detailsId, setDetailsId] = useState<string | null>(null);

  useQueueSync();

  useEffect(() => {
    document.title = `${t('nav.liveQueue')} · QRest`;
  }, [t]);

  const requests = (queue.data ?? []).filter((r) => !department || r.departmentId === department);

  return (
    <Shell>
      <PageTitle title={t('managerQueue.title')} subtitle={t('managerQueue.subtitle')} />
      <ActionNotice notice={actions.notice} onClose={actions.clearNotice} />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <Field label={t('managerQueue.department')} className="w-72">
          {(props) => (
            <Select {...props} value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="">{t('managerQueue.allDepartments')}</option>
              {(departments.data ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {departmentName(d.id, departments.data)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <p className="text-gray-700" role="status">
          {t('managerQueue.count', { count: requests.length })} · {t('queue.sortedBy')}
        </p>
      </div>
      {queue.isPending && <Loading />}
      {queue.isError && <Alert tone="error">{errorText(queue.error)}</Alert>}
      {queue.isSuccess && requests.length === 0 && <Alert tone="info">{t('managerQueue.empty')}</Alert>}
      <ol className="space-y-4">
        {requests.map((request) => (
          <li key={request.id}>
            <RequestCard
              request={request}
              categories={categories.data}
              departments={departments.data}
              showDepartment
              showSuggestionFlag
              onDetails={() => setDetailsId(request.id)}
              actions={
                <>
                  {request.assignee && (
                    <p className="rounded-lg bg-gray-100 px-4 py-3 text-gray-800">{claimedBy(request)}</p>
                  )}
                  <PrioritySelect
                    request={request}
                    disabled={actions.isPending}
                    onChange={(priority) =>
                      actions.run(
                        () => api.changePriority(request.id, priority),
                        { key: 'queue.done.priority', values: { room: request.roomNumber, priority: { key: `priority.${priority}` } } },
                      )
                    }
                  />
                  <ManagerActions request={request} categories={categories.data} actions={actions} />
                </>
              }
            />
          </li>
        ))}
      </ol>
      {detailsId && <RequestDetails id={detailsId} categories={categories.data} onClose={() => setDetailsId(null)} />}
    </Shell>
  );
}

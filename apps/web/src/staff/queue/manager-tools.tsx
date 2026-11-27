/**
 * What a manager or admin can do with an open request: assign or reassign it
 * (POST /requests/:id/reassign, US-LC-05), cancel it (POST /requests/:id/cancel,
 * US-LC-07) and correct its category while it is CREATED
 * (PATCH /requests/:id/category, US-AI-02 2.3, D-AI-5).
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RequestStatus } from '@qrest/shared';
import { api } from '../api';
import { useI18n } from '../i18n';
import { findCategory, suggestionDiffers, type useRequestActions } from './requests';
import type { Category, StaffRequest } from '../types';
import { Button, Field, Select } from '../ui';

/** Staff members a request can go to. GET /dashboard/staff lists every staff member (see-dashboard.puml). */
export function useStaffCandidates() {
  return useQuery({
    queryKey: ['dashboard', 'staff', 'candidates'],
    queryFn: () => api.getStaffPerformance({}),
    staleTime: 60_000,
  });
}

type Runner = ReturnType<typeof useRequestActions>;

export function ManagerActions({
  request,
  categories,
  actions,
  layout = 'stack',
}: {
  request: StaffRequest;
  categories: Category[] | undefined;
  actions: Runner;
  layout?: 'stack' | 'row';
}) {
  const { t, categoryName } = useI18n();
  const candidates = useStaffCandidates();
  const [mode, setMode] = useState<'none' | 'assign' | 'cancel' | 'category'>('none');
  const [staffId, setStaffId] = useState('');
  const [categoryId, setCategoryId] = useState(request.categoryId);
  const room = { room: request.roomNumber };
  const label = <span className="sr-only">: {t('queue.roomNumber', room)}</span>;

  // Staff of the request's department (the API checks it too, 403), with an id for { staffId }.
  const sameDepartment = (candidates.data ?? []).filter(
    (row) => !!row.id && row.departmentId === request.departmentId && row.username !== request.assignee && row.isActive !== false,
  );
  const suggestedAssignee = sameDepartment.find((row) => row.username === request.suggestion?.assignee);
  const suggested = findCategory(categories, request.suggestion?.categoryId ?? null, request.suggestion?.categoryKey);
  const canAssign = request.status === RequestStatus.CREATED || request.status === RequestStatus.ASSIGNED;
  const isCreated = request.status === RequestStatus.CREATED;
  const close = () => setMode('none');

  if (mode === 'assign') {
    return (
      <div className="space-y-3 rounded-lg border border-gray-300 p-3">
        <Field
          label={isCreated ? t('manager.assignTo') : t('manager.reassignTo')}
          hint={sameDepartment.length === 0 && candidates.isSuccess ? t('manager.noCandidates') : undefined}
        >
          {(props) => (
            <Select {...props} value={staffId} onChange={(e) => setStaffId(e.target.value)}>
              <option value="">{t('manager.chooseStaff')}</option>
              {sameDepartment.map((row) => {
                // <option> takes plain text only, so the label is built as one string.
                const parts = [row.username];
                if (row.openNow !== undefined) {
                  const open = t('manager.openNow', { count: row.openNow });
                  parts.push(`(${open})`);
                }
                if (row === suggestedAssignee) parts.push(`· ${t('manager.suggested')}`);
                return (
                  <option key={row.id} value={row.id}>
                    {parts.join(' ')}
                  </option>
                );
              })}
            </Select>
          )}
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            disabled={!staffId || actions.isPending}
            onClick={() => {
              const name = sameDepartment.find((r) => r.id === staffId)?.username ?? '';
              actions.run(() => api.reassign(request.id, staffId), { key: 'queue.done.assign', values: { ...room, name } });
              close();
            }}
          >
            {t('manager.confirmAssign')}
          </Button>
          <Button onClick={close}>{t('common.cancel')}</Button>
        </div>
      </div>
    );
  }

  if (mode === 'cancel') {
    return (
      <div className="space-y-3 rounded-lg border border-red-300 bg-red-50 p-3" role="group" aria-label={t('manager.cancelRequest')}>
        <p className="font-semibold text-red-900">{t('manager.cancelQuestion', room)}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="danger"
            disabled={actions.isPending}
            onClick={() => {
              actions.run(() => api.cancel(request.id), { key: 'queue.done.cancel', values: room });
              close();
            }}
          >
            {t('manager.confirmCancel')}
          </Button>
          <Button onClick={close}>{t('manager.keepRequest')}</Button>
        </div>
      </div>
    );
  }

  if (mode === 'category') {
    return (
      <div className="space-y-3 rounded-lg border border-gray-300 p-3">
        <Field label={t('manager.newCategory')} hint={t('manager.categoryHint')}>
          {(props) => (
            <Select {...props} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {(categories ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {categoryName(c)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            disabled={categoryId === request.categoryId || actions.isPending}
            onClick={() => {
              const chosen = categories?.find((c) => c.id === categoryId);
              if (chosen) actions.run(() => api.changeCategory(request.id, chosen), { key: 'queue.done.category', values: { ...room, category: { categoryId: chosen.id, fallback: categoryName(chosen) } } });
              close();
            }}
          >
            {t('manager.saveCategory')}
          </Button>
          <Button onClick={close}>{t('common.cancel')}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className={layout === 'row' ? 'flex flex-wrap gap-2' : 'flex flex-col gap-2'}>
      {suggestionDiffers(request) && suggested && (
        <Button
          variant="primary"
          disabled={actions.isPending}
          onClick={() =>
            actions.run(() => api.changeCategory(request.id, suggested), { key: 'queue.done.category', values: { ...room, category: { categoryId: suggested.id, fallback: categoryName(suggested) } } })
          }
        >
          {t('manager.changeCategoryTo', { category: categoryName(suggested) })}
          {label}
        </Button>
      )}
      {canAssign && (
        <Button
          onClick={() => {
            // US-AI-03: the suggested assignee is chosen first; the manager decides (D-3).
            setStaffId(suggestedAssignee?.id ?? '');
            setMode('assign');
          }}
        >
          {isCreated ? t('manager.assign') : t('manager.reassign')}
          {label}
        </Button>
      )}
      {isCreated && !suggestionDiffers(request) && (
        <Button onClick={() => setMode('category')}>
          {t('manager.changeCategory')}
          {label}
        </Button>
      )}
      <Button variant="danger" onClick={() => setMode('cancel')}>
        {t('manager.cancelRequest')}
        {label}
      </Button>
    </div>
  );
}

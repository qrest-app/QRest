/**
 * Mockup 08: request categories (US-ADMIN-03): Turkish and English names, the
 * department that receives the requests and the target time (SLA). Removing a
 * category deactivates it (D-ADMIN-1); a new target applies to new requests
 * only (D-ADMIN-3).
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { ApiError, errorKey } from '../errors';
import { useMessageText, type Message, type Notice } from '../notice';
import { useI18n } from '../i18n';
import { useDepartments } from '../queue/requests';
import { openRequestsOf } from './open-requests';
import { Shell } from '../Shell';
import type { Category, NewCategory } from '../types';
import { Alert, Button, Card, Field, Loading, PageTitle, Select, TableScroll, Tag, TextInput, useErrorText } from '../ui';

interface Draft {
  nameTr: string;
  nameEn: string;
  departmentId: string;
  target: string;
}

const empty: Draft = { nameTr: '', nameEn: '', departmentId: '', target: '' };
type Errors = Partial<Record<keyof Draft, Message>>;

export function CategoriesPage() {
  const { t, lang, number, departmentName } = useI18n();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const categories = useQuery({ queryKey: ['admin', 'categories'], queryFn: api.listAllCategories });
  const departments = useDepartments();
  const [editing, setEditing] = useState<Category | null>(null);
  const [draft, setDraft] = useState<Draft>(empty);
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const messageText = useMessageText();
  const [confirming, setConfirming] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    document.title = `${t('nav.categories')} · QRest`;
  }, [t]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
    void queryClient.invalidateQueries({ queryKey: ['categories'] });
  };

  const startEdit = (category: Category) => {
    setEditing(category);
    setErrors({});
    setDraft({
      nameTr: category.nameTr,
      nameEn: category.nameEn,
      departmentId: category.departmentId,
      target: String(category.targetMinutes),
    });
    formRef.current?.querySelector('input')?.focus();
  };

  const stopEdit = () => {
    setEditing(null);
    setDraft(empty);
    setErrors({});
  };

  const save = useMutation({
    mutationFn: (value: NewCategory) => (editing ? api.updateCategory(editing.id, value) : api.createCategory(value)),
    onSuccess: (_c, value) => {
      setNotice({ tone: 'success', key: editing ? 'categories.updated' : 'categories.created', values: { name: { tr: value.nameTr, en: value.nameEn } } });
      stopEdit();
    },
    onError: (error) => {
      // 400 VALIDATION_FAILED names the field (US-ADMIN-03); 409 ALREADY_EXISTS for a used name;
      // 409 HAS_OPEN_REQUESTS when the department changes while staff hold requests of the
      // category (CategoriesService.update): name the rooms, as for an account (D-ADMIN-2).
      const open = openRequestsOf(error);
      if (open) {
        setNotice({ tone: 'error', key: 'categories.departmentHeld', values: { list: { openRequests: open } } });
      } else if (error instanceof ApiError && error.fieldError('slaTargetMinutes')) {
        setErrors({ target: { key: 'categories.targetError' } });
      } else if (error instanceof ApiError && error.fieldError('departmentId')) {
        setErrors({ departmentId: { key: 'categories.departmentRequired' } });
      } else {
        setNotice({ tone: 'error', key: errorKey(error) });
      }
    },
    onSettled: refresh,
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => api.deactivateCategory(id),
    onSuccess: () => setNotice({ tone: 'success', key: 'categories.removed' }),
    onError: (error) => setNotice({ tone: 'error', key: errorKey(error) }),
    onSettled: () => {
      setConfirming(null);
      refresh();
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: Errors = {};
    if (!draft.nameTr.trim()) next.nameTr = { key: 'categories.nameRequired' };
    if (!draft.nameEn.trim()) next.nameEn = { key: 'categories.nameRequired' };
    if (!draft.departmentId) next.departmentId = { key: 'categories.departmentRequired' };
    const target = Number(draft.target);
    if (!/^\d+$/.test(draft.target.trim()) || !Number.isInteger(target) || target <= 0) next.target = { key: 'categories.targetError' };
    setErrors(next);
    if (Object.keys(next).length) {
      // After the render that marks the fields: focus the first one with an error (US-A11Y-02 2.3).
      setTimeout(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    save.mutate({ nameTr: draft.nameTr.trim(), nameEn: draft.nameEn.trim(), departmentId: draft.departmentId, targetMinutes: target });
  };

  const field = (key: keyof Draft) => ({
    value: draft[key],
    onChange: (e: { target: { value: string } }) => setDraft({ ...draft, [key]: e.target.value }),
  });

  return (
    <Shell>
      <PageTitle title={t('categories.title')} subtitle={t('categories.subtitle')} />
      <div className="grid gap-6 2xl:grid-cols-[24rem_1fr]">
        <Card labelledBy="category-form">
          <h2 id="category-form" className="mb-4 text-xl font-bold">
            {editing ? t('categories.editTitle', { name: lang === 'tr' ? editing.nameTr : editing.nameEn }) : t('categories.newTitle')}
          </h2>
          <form ref={formRef} onSubmit={submit} className="space-y-4" noValidate>
            <Field label={t('categories.nameTr')} error={errors.nameTr && messageText(errors.nameTr)}>
              {(props) => <TextInput {...props} lang="tr" {...field('nameTr')} />}
            </Field>
            <Field label={t('categories.nameEn')} error={errors.nameEn && messageText(errors.nameEn)}>
              {(props) => <TextInput {...props} lang="en" {...field('nameEn')} />}
            </Field>
            <Field label={t('categories.department')} error={errors.departmentId && messageText(errors.departmentId)}>
              {(props) => (
                <Select {...props} {...field('departmentId')}>
                  <option value="">{t('common.chooseDepartment')}</option>
                  {(departments.data ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {departmentName(d.id, departments.data)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={t('categories.target')} error={errors.target && messageText(errors.target)}>
              {(props) => <TextInput {...props} inputMode="numeric" {...field('target')} />}
            </Field>
            <Button type="submit" variant="primary" className="w-full" busy={save.isPending}>
              {editing ? t('categories.saveChanges') : t('categories.save')}
            </Button>
            {editing && (
              <Button className="w-full" onClick={stopEdit}>
                {t('common.cancel')}
              </Button>
            )}
          </form>
          <div className="mt-4">
            <Alert tone="info">{t('categories.targetNote')}</Alert>
          </div>
        </Card>

        <Card className="p-0" labelledBy="category-list">
          <h2 id="category-list" className="sr-only">
            {t('categories.listTitle')}
          </h2>
          {notice && (
            <div className="p-4 pb-0">
              <Alert tone={notice.tone}>{messageText(notice)}</Alert>
            </div>
          )}
          {categories.isPending && <div className="p-4"><Loading /></div>}
          {categories.isError && <div className="p-4"><Alert tone="error">{errorText(categories.error)}</Alert></div>}
          {categories.data && (
            <TableScroll labelledBy="category-list">
              <table className="w-full min-w-[44rem] text-left">
                <thead>
                  <tr className="border-b border-gray-200 text-sm tracking-wide text-gray-700 uppercase">
                    <th scope="col" className="px-4 py-3">{t('categories.colName')}</th>
                    <th scope="col" className="px-4 py-3">{t('categories.colDepartment')}</th>
                    <th scope="col" className="px-4 py-3">{t('categories.colTarget')}</th>
                    <th scope="col" className="px-4 py-3 text-right">{t('categories.colRequests')}</th>
                    <th scope="col" className="px-4 py-3">{t('common.status')}</th>
                    <th scope="col" className="px-4 py-3 text-right">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.data.map((category) => {
                    const main = lang === 'tr' ? category.nameTr : category.nameEn;
                    const other = lang === 'tr' ? category.nameEn : category.nameTr;
                    return (
                      <tr key={category.id} className="border-b border-gray-100">
                        <th scope="row" className="px-4 py-3">
                          <span className="block font-bold" lang={lang}>{main}</span>
                          <span className="block font-normal text-gray-700">
                            {lang === 'tr' ? 'EN' : 'TR'}: <span lang={lang === 'tr' ? 'en' : 'tr'}>{other}</span>
                          </span>
                        </th>
                        <td className="px-4 py-3">{departmentName(category.departmentId, departments.data)}</td>
                        <td className="px-4 py-3 whitespace-nowrap">{t('common.minutes', { minutes: category.targetMinutes })}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{category.requestCount === undefined ? '—' : number(category.requestCount)}</td>
                        <td className="px-4 py-3">
                          {category.isActive ? <Tag tone="success">{t('common.active')}</Tag> : <Tag tone="muted">{t('common.inactive')}</Tag>}
                        </td>
                        <td className="px-4 py-3">
                          {!category.isActive ? (
                            <p className="text-right text-gray-700">{t('categories.notOffered')}</p>
                          ) : confirming === category.id ? (
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <span className="font-semibold text-red-900">{t('categories.confirmRemove', { name: main })}</span>
                              <Button variant="danger" busy={deactivate.isPending} onClick={() => deactivate.mutate(category.id)}>
                                {t('categories.confirmYes')}
                              </Button>
                              <Button onClick={() => setConfirming(null)}>{t('common.cancel')}</Button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap justify-end gap-2">
                              <Button onClick={() => startEdit(category)}>
                                {t('common.edit')}
                                <span className="sr-only">: {main}</span>
                              </Button>
                              <Button variant="danger" onClick={() => setConfirming(category.id)}>
                                {t('categories.remove')}
                                <span className="sr-only">: {main}</span>
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TableScroll>
          )}
          <p className="border-t border-gray-200 p-4 text-gray-700">{t('categories.removeNote')}</p>
        </Card>
      </div>
    </Shell>
  );
}

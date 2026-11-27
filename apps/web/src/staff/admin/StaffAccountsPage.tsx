/**
 * Mockup 11: staff accounts (US-ADMIN-02). Create, change role and department,
 * set a new password, deactivate (never delete, D-ADMIN-1). The API refuses to
 * deactivate an account that owns open requests and names them (D-ADMIN-2), and
 * protects the last active admin (2.7); the screen shows both, and does not
 * offer what would break the last-admin rule.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiErrorCode, UserRole } from '@qrest/shared';
import { api } from '../api';
import { ApiError, errorKey } from '../errors';
import { useMessageText, type Message, type Notice } from '../notice';
import { useI18n } from '../i18n';
import { useDepartments } from '../queue/requests';
import { describeOpenRequests } from './open-requests';
import { Shell } from '../Shell';
import type { NewStaffAccount, OpenRequestRef, StaffAccount } from '../types';
import { Alert, Button, Card, Field, Loading, PageTitle, Select, TableScroll, Tag, TextInput, useErrorText } from '../ui';

const roles = [UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN];

function RolePicker({ value, onChange, name }: { value: UserRole; onChange: (role: UserRole) => void; name: string }) {
  const { t } = useI18n();
  return (
    <fieldset>
      <legend className="mb-1 block text-sm font-semibold text-gray-800">{t('staff.role')}</legend>
      <div className="inline-flex w-full overflow-hidden rounded-lg border border-gray-400">
        {roles.map((role) => (
          <label
            key={role}
            className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center px-3 font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-blue-600 ${
              value === role ? 'bg-gray-900 text-white' : 'bg-white text-gray-800'
            }`}
          >
            <input type="radio" name={name} value={role} checked={value === role} onChange={() => onChange(role)} className="sr-only" />
            {t(`roles.${role}`)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface Blocked {
  username: string;
  reason: 'open' | 'lastAdmin' | 'other';
  open?: OpenRequestRef[];
  message?: Message;
}

export function StaffAccountsPage() {
  const { t, date, number, departmentName } = useI18n();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const accounts = useQuery({ queryKey: ['admin', 'staff'], queryFn: api.listStaffAccounts });
  const departments = useDepartments();
  const [draft, setDraft] = useState<NewStaffAccount>({ username: '', role: UserRole.STAFF, departmentId: null, password: '' });
  const [errors, setErrors] = useState<Partial<Record<'username' | 'departmentId' | 'password', Message>>>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const messageText = useMessageText();
  const [blocked, setBlocked] = useState<Blocked | null>(null);
  const [resetFor, setResetFor] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState<Message | null>(null);
  const [roleFor, setRoleFor] = useState<StaffAccount | null>(null);
  const [roleDraft, setRoleDraft] = useState<{ role: UserRole; departmentId: string | null }>({ role: UserRole.STAFF, departmentId: null });
  const [confirming, setConfirming] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const resetRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = `${t('nav.staffAccounts')} · QRest`;
  }, [t]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'staff'] });
  const focusInvalid = () => setTimeout(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());

  const create = useMutation({
    mutationFn: (account: NewStaffAccount) => api.createStaffAccount(account),
    onSuccess: (_a, account) => {
      setNotice({ tone: 'success', key: 'staff.created', values: { name: account.username } });
      setDraft({ username: '', role: UserRole.STAFF, departmentId: null, password: '' });
      setErrors({});
    },
    onError: (error) => {
      // 409 ALREADY_EXISTS for the username; 400 VALIDATION_FAILED with errors.departmentId (US-ADMIN-02).
      if (error instanceof ApiError && error.code === ApiErrorCode.ALREADY_EXISTS) setErrors({ username: { key: 'staff.usernameTaken' } });
      else if (error instanceof ApiError && error.fieldError('departmentId')) setErrors({ departmentId: { key: 'staff.departmentRequired' } });
      else setNotice({ tone: 'error', key: errorKey(error) });
      focusInvalid();
    },
    onSettled: refresh,
  });

  const setPassword = useMutation({
    mutationFn: ({ username, password }: { username: string; password: string }) => api.setStaffPassword(username, password),
    onSuccess: (_r, { username }) => {
      setNotice({ tone: 'success', key: 'staff.passwordSet', values: { name: username } });
      setResetFor(null);
      setNewPassword('');
    },
    onError: (error) => setPasswordError({ key: errorKey(error) }),
  });

  const changeRole = useMutation({
    mutationFn: ({ username, change }: { username: string; change: { role: UserRole; departmentId: string | null } }) =>
      api.updateStaffAccount(username, change),
    onSuccess: (_a, { username }) => {
      setNotice({ tone: 'success', key: 'staff.roleChanged', values: { name: username } });
      setRoleFor(null);
    },
    onError: (error, { username }) => {
      if (error instanceof ApiError && error.code === ApiErrorCode.LAST_ADMIN) setBlocked({ username, reason: 'lastAdmin' });
      else setNotice({ tone: 'error', key: errorKey(error) });
    },
    onSettled: refresh,
  });

  const deactivate = useMutation({
    mutationFn: (username: string) => api.deactivateStaffAccount(username),
    onSuccess: (_r, username) => {
      setBlocked(null);
      setNotice({ tone: 'success', key: 'staff.deactivated', values: { name: username } });
    },
    onError: (error, username) => {
      const body = error instanceof ApiError ? (error.body as { openRequests?: OpenRequestRef[] } | undefined) : undefined;
      if (error instanceof ApiError && error.code === ApiErrorCode.HAS_OPEN_REQUESTS && body?.openRequests?.length) {
        setBlocked({ username, reason: 'open', open: body.openRequests });
      } else if (error instanceof ApiError && error.code === ApiErrorCode.LAST_ADMIN) {
        setBlocked({ username, reason: 'lastAdmin' });
      } else {
        setBlocked({ username, reason: 'other', message: { key: errorKey(error) } });
      }
    },
    onSettled: () => {
      setConfirming(null);
      void refresh();
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (!draft.username.trim()) next.username = { key: 'staff.usernameRequired' };
    if (draft.role === UserRole.STAFF && !draft.departmentId) next.departmentId = { key: 'staff.departmentRequired' };
    if (!draft.password) next.password = { key: 'staff.passwordRequired' };
    setErrors(next);
    if (Object.keys(next).length) {
      focusInvalid();
      return;
    }
    create.mutate({
      ...draft,
      username: draft.username.trim(),
      departmentId: draft.role === UserRole.STAFF ? draft.departmentId : null,
    });
  };

  const openReset = (username: string) => {
    setResetFor(username);
    setNewPassword('');
    setPasswordError(null);
    setTimeout(() => resetRef.current?.focus());
  };

  const all = accounts.data ?? [];
  const activeAdmins = all.filter((a) => a.role === UserRole.ADMIN && a.isActive);
  const shown = all.filter((a) => a.username.toLowerCase().includes(search.trim().toLowerCase()));
  const describeOpen = (refs: OpenRequestRef[]) => describeOpenRequests(refs, t);

  return (
    <Shell>
      <PageTitle title={t('staff.title')} subtitle={t('staff.subtitle')} />
      {notice && (
        <div className="mb-4">
          <Alert tone={notice.tone}>{messageText(notice)}</Alert>
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-[1fr_28rem]">
        <Card labelledBy="new-account">
          <h2 id="new-account" className="mb-4 text-xl font-bold">
            {t('staff.newTitle')}
          </h2>
          <form ref={formRef} onSubmit={submit} className="grid gap-4 md:grid-cols-2" noValidate>
            <Field label={t('staff.username')} error={errors.username && messageText(errors.username)}>
              {(props) => (
                <TextInput
                  {...props}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={draft.username}
                  onChange={(e) => setDraft({ ...draft, username: e.target.value })}
                />
              )}
            </Field>
            <RolePicker name="new-role" value={draft.role} onChange={(role) => setDraft({ ...draft, role })} />
            <Field label={t('staff.departmentForStaff')} error={errors.departmentId && messageText(errors.departmentId)}>
              {(props) => (
                <Select
                  {...props}
                  disabled={draft.role !== UserRole.STAFF}
                  value={draft.role === UserRole.STAFF ? draft.departmentId ?? '' : ''}
                  onChange={(e) => setDraft({ ...draft, departmentId: e.target.value || null })}
                >
                  <option value="">{draft.role === UserRole.STAFF ? t('common.chooseDepartment') : t('staff.noDepartment')}</option>
                  {(departments.data ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {departmentName(d.id, departments.data)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={t('staff.firstPassword')} hint={t('staff.firstPasswordHint')} error={errors.password && messageText(errors.password)}>
              {(props) => (
                <TextInput
                  {...props}
                  type="password"
                  autoComplete="new-password"
                  value={draft.password}
                  onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                />
              )}
            </Field>
            <Button type="submit" variant="primary" className="md:col-span-2" busy={create.isPending}>
              {t('staff.create')}
            </Button>
          </form>
        </Card>

        <div className="space-y-6">
          {resetFor && (
            <Card labelledBy="reset-title">
              <h2 id="reset-title" className="mb-4 text-xl font-bold">
                {t('staff.resetTitle', { name: resetFor })}
              </h2>
              <form
                className="space-y-4"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newPassword) {
                    setPasswordError({ key: 'staff.passwordRequired' });
                    resetRef.current?.focus();
                    return;
                  }
                  setPassword.mutate({ username: resetFor, password: newPassword });
                }}
              >
                <Field label={t('staff.newPassword')} hint={t('staff.newPasswordHint')} error={passwordError ? messageText(passwordError) : undefined}>
                  {(props) => (
                    <TextInput
                      {...props}
                      ref={resetRef}
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  )}
                </Field>
                <div className="flex gap-3">
                  <Button type="submit" variant="primary" className="flex-1" busy={setPassword.isPending}>
                    {t('staff.setPassword')}
                  </Button>
                  <Button onClick={() => setResetFor(null)}>{t('common.cancel')}</Button>
                </div>
              </form>
            </Card>
          )}
          {roleFor && (
            <Card labelledBy="role-title">
              <h2 id="role-title" className="mb-4 text-xl font-bold">
                {t('staff.roleTitle', { name: roleFor.username })}
              </h2>
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  changeRole.mutate({
                    username: roleFor.username,
                    change: { role: roleDraft.role, departmentId: roleDraft.role === UserRole.STAFF ? roleDraft.departmentId : null },
                  });
                }}
              >
                <RolePicker name="change-role" value={roleDraft.role} onChange={(role) => setRoleDraft({ ...roleDraft, role })} />
                <Field label={t('staff.departmentForStaff')}>
                  {(props) => (
                    <Select
                      {...props}
                      disabled={roleDraft.role !== UserRole.STAFF}
                      value={roleDraft.role === UserRole.STAFF ? roleDraft.departmentId ?? '' : ''}
                      onChange={(e) => setRoleDraft({ ...roleDraft, departmentId: e.target.value || null })}
                    >
                      <option value="">{roleDraft.role === UserRole.STAFF ? t('common.chooseDepartment') : t('staff.noDepartment')}</option>
                      {(departments.data ?? []).map((d) => (
                        <option key={d.id} value={d.id}>
                          {departmentName(d.id, departments.data)}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <div className="flex gap-3">
                  <Button
                    type="submit"
                    variant="primary"
                    className="flex-1"
                    busy={changeRole.isPending}
                    disabled={roleDraft.role === UserRole.STAFF && !roleDraft.departmentId}
                  >
                    {t('staff.saveRole')}
                  </Button>
                  <Button onClick={() => setRoleFor(null)}>{t('common.cancel')}</Button>
                </div>
              </form>
            </Card>
          )}
        </div>
      </div>

      <Card className="mt-6 p-0" labelledBy="accounts-list">
        <h2 id="accounts-list" className="sr-only">
          {t('staff.listTitle')}
        </h2>
        <div className="flex flex-wrap items-end gap-4 border-b border-gray-200 p-4">
          <Field label={t('staff.search')} className="w-64">
            {(props) => <TextInput {...props} type="search" value={search} onChange={(e) => setSearch(e.target.value)} />}
          </Field>
          <p className="pb-2 text-gray-700" role="status">
            {t('staff.count', { total: all.length, active: all.filter((a) => a.isActive).length })}
          </p>
        </div>
        {blocked && (
          <div className="p-4 pb-0">
            <Alert tone="error" title={t(blocked.reason === 'open' ? 'staff.cannotDeactivate' : 'staff.cannotChange', { name: blocked.username })}>
              {blocked.reason === 'open' && t('staff.ownsOpen', { list: describeOpen(blocked.open ?? []) })}
              {blocked.reason === 'lastAdmin' && t('staff.lastAdmin')}
              {blocked.reason === 'other' && blocked.message && messageText(blocked.message)}
            </Alert>
          </div>
        )}
        {accounts.isPending && <div className="p-4"><Loading /></div>}
        {accounts.isError && <div className="p-4"><Alert tone="error">{errorText(accounts.error)}</Alert></div>}
        {accounts.data && (
          <TableScroll labelledBy="accounts-list">
            <table className="w-full min-w-[56rem] text-left">
              <thead>
                <tr className="border-b border-gray-200 text-sm tracking-wide text-gray-700 uppercase">
                  <th scope="col" className="px-4 py-3">{t('staff.colUsername')}</th>
                  <th scope="col" className="px-4 py-3">{t('staff.role')}</th>
                  <th scope="col" className="px-4 py-3">{t('staff.colDepartment')}</th>
                  <th scope="col" className="px-4 py-3 text-right">{t('staff.colOpen')}</th>
                  <th scope="col" className="px-4 py-3">{t('common.status')}</th>
                  <th scope="col" className="px-4 py-3 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((account) => {
                  const onlyAdmin = account.role === UserRole.ADMIN && account.isActive && activeAdmins.length <= 1;
                  const highlighted = blocked?.username === account.username;
                  return (
                    <tr key={account.username} className={`border-b border-gray-100 ${highlighted ? 'bg-red-50' : ''}`}>
                      <th scope="row" className="px-4 py-3 font-bold">{account.username}</th>
                      <td className="px-4 py-3">{t(`roles.${account.role}`)}</td>
                      <td className="px-4 py-3">{account.role === UserRole.STAFF ? departmentName(account.departmentId, departments.data) : '—'}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {account.role === UserRole.STAFF && account.openRequests !== undefined ? number(account.openRequests) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {account.isActive ? <Tag tone="success">{t('common.active')}</Tag> : <Tag tone="muted">{t('common.inactive')}</Tag>}
                      </td>
                      <td className="px-4 py-3">
                        {!account.isActive ? (
                          <p className="text-right text-gray-700">
                            {account.deactivatedAt ? t('staff.deactivatedOn', { date: date(account.deactivatedAt) }) : t('staff.cannotLogIn')}
                          </p>
                        ) : confirming === account.username ? (
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <span className="font-semibold text-red-900">{t('staff.confirmDeactivate', { name: account.username })}</span>
                            <Button variant="danger" busy={deactivate.isPending} onClick={() => deactivate.mutate(account.username)}>
                              {t('staff.confirmYes')}
                            </Button>
                            <Button onClick={() => setConfirming(null)}>{t('common.cancel')}</Button>
                          </div>
                        ) : (
                          <div className="flex flex-col items-end gap-1">
                            <div className="flex flex-wrap justify-end gap-2">
                              <Button onClick={() => openReset(account.username)}>
                                {t('staff.resetPassword')}
                                <span className="sr-only">: {account.username}</span>
                              </Button>
                              {!onlyAdmin && (
                                <>
                                  <Button
                                    onClick={() => {
                                      setRoleFor(account);
                                      setRoleDraft({ role: account.role, departmentId: account.departmentId });
                                    }}
                                  >
                                    {t('staff.changeRole')}
                                    <span className="sr-only">: {account.username}</span>
                                  </Button>
                                  <Button
                                    variant="danger"
                                    onClick={() => {
                                      setBlocked(null);
                                      setConfirming(account.username);
                                    }}
                                  >
                                    {t('staff.deactivate')}
                                    <span className="sr-only">: {account.username}</span>
                                  </Button>
                                </>
                              )}
                            </div>
                            {onlyAdmin && <p className="text-gray-700">{t('staff.onlyAdmin')}</p>}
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
        <p className="border-t border-gray-200 p-4 text-gray-700">{t('staff.footnote')}</p>
      </Card>
    </Shell>
  );
}


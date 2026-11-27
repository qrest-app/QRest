/** Mockup 07: rooms (US-ADMIN-01). Removing a room deactivates it (D-ADMIN-1). */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { ApiErrorCode } from '@qrest/shared';
import { ApiError, errorKey } from '../errors';
import { useMessageText, type Message, type Notice } from '../notice';
import { useI18n } from '../i18n';
import { useNavigate } from 'react-router';
import { Shell } from '../Shell';
import { Alert, Button, Card, Field, Loading, PageTitle, TableScroll, Tag, TextInput, useErrorText } from '../ui';

export function RoomsPage() {
  const { t, date, number } = useI18n();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const rooms = useQuery({ queryKey: ['admin', 'rooms'], queryFn: api.listRooms });
  const [roomNumber, setRoomNumber] = useState('');
  const [formError, setFormError] = useState<{ banner: Message; field: Message } | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const messageText = useMessageText();
  const [search, setSearch] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = `${t('nav.rooms')} · QRest`;
  }, [t]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'rooms'] });

  const create = useMutation({
    mutationFn: (value: string) => api.createRoom(value),
    onSuccess: (_room, value) => {
      setRoomNumber('');
      setFormError(null);
      setNotice({ tone: 'success', key: 'rooms.added', values: { room: value } });
    },
    onError: (error, value) => {
      if (error instanceof ApiError && error.code === ApiErrorCode.ALREADY_EXISTS) {
        setFormError({ banner: { key: 'rooms.existsBanner', values: { room: value } }, field: { key: 'rooms.existsField' } });
      } else {
        setFormError({ banner: { key: errorKey(error) }, field: { key: errorKey(error) } });
      }
      inputRef.current?.focus();
    },
    onSettled: refresh,
  });

  const deactivate = useMutation({
    mutationFn: (value: string) => api.deactivateRoom(value),
    onSuccess: (_r, value) => setNotice({ tone: 'success', key: 'rooms.removed', values: { room: value } }),
    onError: (error) => setNotice({ tone: 'error', key: errorKey(error) }),
    onSettled: () => {
      setConfirming(null);
      void refresh();
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = roomNumber.trim();
    if (!value) {
      setFormError({ banner: { key: 'rooms.missing' }, field: { key: 'rooms.missing' } });
      inputRef.current?.focus();
      return;
    }
    create.mutate(value);
  };

  const all = rooms.data ?? [];
  const active = all.filter((r) => r.isActive).length;
  const shown = all.filter((r) => r.number.includes(search.trim()));

  return (
    <Shell>
      <PageTitle title={t('nav.rooms')} subtitle={t('rooms.summary', { active, inactive: all.length - active })} />
      <div className="grid gap-6 xl:grid-cols-[24rem_1fr]">
        <div>
          <Card labelledBy="add-room">
            <h2 id="add-room" className="mb-4 text-xl font-bold">
              {t('rooms.addTitle')}
            </h2>
            <form onSubmit={submit} className="space-y-4" noValidate>
              {formError && <Alert tone="error">{messageText(formError.banner)}</Alert>}
              <Field label={t('rooms.number')} error={formError ? messageText(formError.field) : undefined}>
                {(props) => (
                  <TextInput
                    {...props}
                    ref={inputRef}
                    inputMode="numeric"
                    autoComplete="off"
                    value={roomNumber}
                    onChange={(e) => setRoomNumber(e.target.value)}
                  />
                )}
              </Field>
              <Button type="submit" variant="primary" className="w-full" busy={create.isPending}>
                {t('rooms.add')}
              </Button>
            </form>
            <div className="mt-4">
              <Alert tone="info">{t('rooms.removeNote')}</Alert>
            </div>
          </Card>
        </div>

        <Card className="p-0" labelledBy="rooms-list">
          <h2 id="rooms-list" className="sr-only">
            {t('rooms.listTitle')}
          </h2>
          <div className="flex flex-wrap items-end gap-4 border-b border-gray-200 p-4">
            <Field label={t('rooms.search')} className="w-64">
              {(props) => <TextInput {...props} type="search" inputMode="numeric" value={search} onChange={(e) => setSearch(e.target.value)} />}
            </Field>
            <p className="pb-2 text-gray-700" role="status">
              {t('common.showingOf', { shown: shown.length, total: all.length })}
            </p>
          </div>
          {notice && (
            <div className="p-4 pb-0">
              <Alert tone={notice.tone}>{messageText(notice)}</Alert>
            </div>
          )}
          {rooms.isPending && <div className="p-4"><Loading /></div>}
          {rooms.isError && <div className="p-4"><Alert tone="error">{errorText(rooms.error)}</Alert></div>}
          {rooms.data && (
            <TableScroll labelledBy="rooms-list">
              <table className="w-full min-w-[36rem] text-left">
                <thead>
                  <tr className="border-b border-gray-200 text-sm tracking-wide text-gray-700 uppercase">
                    <th scope="col" className="px-4 py-3">{t('rooms.colRoom')}</th>
                    <th scope="col" className="px-4 py-3">{t('common.status')}</th>
                    <th scope="col" className="px-4 py-3 text-right">{t('rooms.colRequests')}</th>
                    <th scope="col" className="px-4 py-3 text-right">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((room) => (
                    <tr key={room.number} className="border-b border-gray-100">
                      <th scope="row" className="px-4 py-3 text-lg font-bold">{room.number}</th>
                      <td className="px-4 py-3">
                        {room.isActive ? <Tag tone="success">{t('common.active')}</Tag> : <Tag tone="muted">{t('common.inactive')}</Tag>}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{room.requestCount === undefined ? '—' : number(room.requestCount)}</td>
                      <td className="px-4 py-3">
                        {room.isActive ? (
                          confirming === room.number ? (
                            <div className="flex flex-wrap items-center justify-end gap-2" role="group" aria-label={t('rooms.confirmRemove', { room: room.number })}>
                              <span className="font-semibold text-red-900">{t('rooms.confirmRemove', { room: room.number })}</span>
                              <Button variant="danger" busy={deactivate.isPending} onClick={() => deactivate.mutate(room.number)}>
                                {t('rooms.confirmYes')}
                              </Button>
                              <Button onClick={() => setConfirming(null)}>{t('common.cancel')}</Button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap justify-end gap-2">
                              <Button onClick={() => navigate(`/admin/qr-codes?room=${encodeURIComponent(room.number)}`)}>
                                {t('rooms.qrCode')}
                                <span className="sr-only">: {t('queue.roomNumber', { room: room.number })}</span>
                              </Button>
                              <Button variant="danger" onClick={() => setConfirming(room.number)}>
                                {t('rooms.remove')}
                                <span className="sr-only">: {t('queue.roomNumber', { room: room.number })}</span>
                              </Button>
                            </div>
                          )
                        ) : (
                          <p className="text-right text-gray-700">
                            {room.deactivatedAt ? t('rooms.removedOn', { date: date(room.deactivatedAt) }) : t('rooms.removedNoDate')}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          )}
        </Card>
      </div>
    </Shell>
  );
}

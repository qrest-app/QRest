/**
 * Mockup 09: print room QR codes (US-ADMIN-04, US-QR-03). One PNG per room
 * (GET /admin/rooms/:number/qr.png) or one PDF with a page per room
 * (POST /admin/rooms/qr.pdf). The link inside comes from the environment's
 * configuration (D-ADMIN-4); the preview shows it before printing.
 */
import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { api } from '../api';
import { errorKey } from '../errors';
import { useI18n } from '../i18n';
import { useMessageText, type Notice } from '../notice';
import { Shell } from '../Shell';
import { Alert, Button, Card, Loading, PageTitle, saveBlob, useErrorText } from '../ui';

function QrPreview({ room }: { room: string }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const png = useQuery({ queryKey: ['admin', 'qr', room], queryFn: () => api.getQrPng(room), staleTime: Infinity });
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!png.data) return;
    const objectUrl = URL.createObjectURL(png.data);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [png.data]);
  return (
    <figure className="rounded-lg border border-gray-300 bg-white p-4 text-center shadow-sm">
      {png.isError ? <Alert tone="error">{errorText(png.error)}</Alert> : url ? <img src={url} alt={t('qr.previewAlt', { room })} className="mx-auto w-48" /> : <Loading />}
      <figcaption className="mt-2">
        <span className="block text-2xl font-bold">{t('queue.roomNumber', { room })}</span>
        <span className="block text-sm text-gray-700" lang="tr">Hizmet talebi için okutun</span>
        <span className="block text-sm text-gray-700" lang="en">Scan to request service</span>
      </figcaption>
    </figure>
  );
}

export function QrCodesPage() {
  const { t } = useI18n();
  const errorText = useErrorText();
  const rooms = useQuery({ queryKey: ['admin', 'rooms'], queryFn: api.listRooms });
  const [searchParams] = useSearchParams();
  const [selected, setSelected] = useState<string[]>(() => {
    const room = searchParams.get('room');
    return room ? [room] : [];
  });
  const [format, setFormat] = useState<'png' | 'pdf'>(selected.length === 1 ? 'png' : 'pdf');
  const [notice, setNotice] = useState<Notice | null>(null);
  const messageText = useMessageText();

  useEffect(() => {
    document.title = `${t('nav.qrCodes')} · QRest`;
  }, [t]);

  const active = useMemo(() => (rooms.data ?? []).filter((r) => r.isActive).map((r) => r.number), [rooms.data]);
  const chosen = selected.filter((n) => active.includes(n));
  const first = chosen[0];
  const link = useQuery({ queryKey: ['admin', 'qr-link', first], queryFn: () => api.createQrLink(first!), enabled: !!first, staleTime: Infinity });

  const toggle = (number: string) =>
    setSelected((list) => (list.includes(number) ? list.filter((n) => n !== number) : [...list, number]));

  const download = useMutation({
    mutationFn: async () => {
      if (format === 'pdf') {
        saveBlob(await api.getQrPdf(chosen), `qrest-qr-codes-${chosen.length}-rooms.pdf`);
      } else {
        for (const number of chosen) saveBlob(await api.getQrPng(number), `qrest-room-${number}.png`);
      }
    },
    onSuccess: () => setNotice({ tone: 'success', key: 'qr.downloaded', values: { count: chosen.length } }),
    onError: (error) => setNotice({ tone: 'error', key: errorKey(error) }),
  });

  const linkBase = link.data?.link ? link.data.link.replace(/\/g\/.*$/, '/g/…') : null;

  return (
    <Shell>
      <PageTitle title={t('qr.title')} subtitle={t('qr.subtitle')} />
      <div className="grid gap-6 xl:grid-cols-[28rem_1fr]">
        <Card labelledBy="choose-rooms">
          <h2 id="choose-rooms" className="text-xl font-bold">
            {t('qr.chooseRooms')}
          </h2>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p role="status" className="text-gray-700">
              {t('qr.selected', { count: chosen.length })}
            </p>
            <Button onClick={() => setSelected(chosen.length === active.length ? [] : active)}>
              {chosen.length === active.length && active.length > 0 ? t('qr.selectNone') : t('qr.selectAll')}
            </Button>
          </div>
          {rooms.isPending && <Loading />}
          {rooms.isError && <Alert tone="error">{errorText(rooms.error)}</Alert>}
          <fieldset className="mt-3">
            <legend className="sr-only">{t('qr.chooseRooms')}</legend>
            <ul className="max-h-96 divide-y divide-gray-200 overflow-y-auto">
              {active.map((number) => (
                <li key={number}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
                    <input type="checkbox" className="h-5 w-5 accent-blue-800" checked={chosen.includes(number)} onChange={() => toggle(number)} />
                    <span className="text-lg">{t('queue.roomNumber', { room: number })}</span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>

          <fieldset className="mt-6">
            <legend className="text-xl font-bold">{t('qr.chooseFormat')}</legend>
            <div className="mt-3 space-y-3">
              {(['png', 'pdf'] as const).map((value) => (
                <label
                  key={value}
                  className={`flex cursor-pointer gap-3 rounded-lg border p-4 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-blue-600 ${
                    format === value ? 'border-2 border-blue-800 bg-blue-50' : 'border-gray-300'
                  }`}
                >
                  <input type="radio" name="format" value={value} checked={format === value} onChange={() => setFormat(value)} className="mt-1 h-5 w-5 accent-blue-800" />
                  <span>
                    <span className="block font-bold">{t(`qr.${value}Title`)}</span>
                    <span className="block text-gray-700">{t(`qr.${value}Note`)}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {notice && (
            <div className="mt-4">
              <Alert tone={notice.tone}>{messageText(notice)}</Alert>
            </div>
          )}
          <Button variant="primary" className="mt-4 w-full" disabled={chosen.length === 0} busy={download.isPending} onClick={() => download.mutate()}>
            {chosen.length === 0
              ? t('qr.chooseFirst')
              : format === 'pdf'
                ? t('qr.downloadPdf', { count: chosen.length })
                : t('qr.downloadPng', { count: chosen.length })}
          </Button>
        </Card>

        <Card labelledBy="preview-title">
          <h2 id="preview-title" className="text-center text-xl font-bold">
            {t('qr.preview')}
          </h2>
          <p className="mt-1 text-center text-gray-700">
            {chosen.length === 0
              ? t('qr.previewEmpty')
              : linkBase
                ? t('qr.previewLink', { count: chosen.length, link: linkBase })
                : t('qr.previewCount', { count: chosen.length })}
          </p>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 2xl:grid-cols-3">
            {chosen.slice(0, 6).map((number) => (
              <QrPreview key={number} room={number} />
            ))}
          </div>
          {chosen.length > 6 && <p className="mt-4 text-center text-gray-700">{t('qr.more', { count: chosen.length - 6 })}</p>}
        </Card>
      </div>
    </Shell>
  );
}

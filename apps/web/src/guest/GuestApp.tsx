import { useEffect, useRef, useState, type FormEvent } from 'react';
import { RequestStatus } from '@qrest/shared';
import { cancelGuestRequest, createGuestRequest, getGuestCategories, getGuestRequest, getGuestRequests, openGuestStatusStream, rateGuestRequest, resolveGuestRoom } from './api';
import { guestText, useGuestLanguage } from './i18n';
import { GuestApiError, type GuestCategory, type GuestLanguage, type GuestRequest, type GuestRoute } from './types';

type GuestAppProps = {
  qrToken: string;
  route: GuestRoute;
  onNavigate: (route: GuestRoute) => void;
};

type TextKey = Parameters<typeof guestText>[1];

function text(language: GuestLanguage, key: TextKey, values: Record<string, string | number> = {}) {
  return Object.entries(values).reduce((message, [name, value]) => message.replaceAll(`{${name}}`, String(value)), guestText(language, key));
}

function apiErrorKey(error: unknown): TextKey {
  if (!(error instanceof GuestApiError)) return 'guest.errorGeneric';
  if (error.code === 'INVALID_QR_TOKEN') return 'guest.errorInvalidRoom';
  if (error.code === 'CANNOT_CANCEL') return 'guest.errorCannotCancel';
  if (error.code === 'INVALID_STATUS') return 'guest.errorCannotRate';
  if (error.code === 'NOT_FOUND' || error.code === 'REQUEST_NOT_FOUND') return 'guest.errorRequestNotFound';
  if (error.code === 'VALIDATION_ERROR') return 'guest.errorValidation';
  if (error.code === 'NETWORK_ERROR') return 'guest.errorNetwork';
  if (error.status === 0) return 'guest.errorNetwork';
  if (error.status === 503) return 'guest.errorServer';
  if (error.status === 401) return 'guest.errorInvalidRoom';
  if (error.status === 403) return 'guest.errorForbidden';
  if (error.status === 404) return 'guest.errorNotFound';
  if (error.status === 409) return 'guest.errorCannotRate';
  if (error.status === 400) return 'guest.errorValidation';
  return 'guest.errorGeneric';
}

function statusTextKey(status: GuestRequest['status']): TextKey {
  switch (status) {
    case RequestStatus.CREATED: return 'guest.statusReceived';
    case RequestStatus.ASSIGNED: return 'guest.statusAssigned';
    case RequestStatus.IN_PROGRESS: return 'guest.statusInProgress';
    case RequestStatus.DONE: return 'guest.statusDone';
    case RequestStatus.RATED: return 'guest.statusRated';
    case RequestStatus.CANCELLED: return 'guest.statusCancelled';
    default: return 'guest.statusReceived';
  }
}

function statusHeadlineKey(status: GuestRequest['status']): TextKey {
  switch (status) {
    case RequestStatus.CREATED: return 'guest.statusHeadlineReceived';
    case RequestStatus.ASSIGNED: return 'guest.statusHeadlineAssigned';
    case RequestStatus.IN_PROGRESS: return 'guest.statusHeadlineInProgress';
    case RequestStatus.DONE: return 'guest.statusHeadlineDone';
    case RequestStatus.RATED: return 'guest.statusHeadlineRated';
    case RequestStatus.CANCELLED: return 'guest.statusHeadlineCancelled';
    default: return 'guest.statusHeadlineReceived';
  }
}

function formatTime(language: GuestLanguage, value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(language === 'tr' ? 'tr-TR' : 'en-GB', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' }).format(date);
}

function LanguageSwitch({ language, onChange }: { language: GuestLanguage; onChange: (language: GuestLanguage) => void }) {
  return (
    <div className="flex items-center gap-2" aria-label={guestText(language, 'guest.language')}>
      <button type="button" lang="tr" aria-pressed={language === 'tr'} className="min-h-11 min-w-11 rounded-md border px-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" onClick={() => onChange('tr')}>{guestText(language, 'guest.turkish')}</button>
      <button type="button" lang="en" aria-pressed={language === 'en'} className="min-h-11 min-w-11 rounded-md border px-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" onClick={() => onChange('en')}>{guestText(language, 'guest.english')}</button>
    </div>
  );
}

function LanguageOnlyHeader({ language, onLanguageChange }: {
  language: GuestLanguage;
  onLanguageChange: (language: GuestLanguage) => void;
}) {
  return (
    <header className="flex justify-end border-b bg-white px-5 py-4">
      <LanguageSwitch language={language} onChange={onLanguageChange} />
    </header>
  );
}

function GuestHeader({ route, room, language, onLanguageChange, navigate }: {
  route: GuestRoute;
  room: string;
  language: GuestLanguage;
  onLanguageChange: (language: GuestLanguage) => void;
  navigate: GuestAppProps['onNavigate'];
}) {
  const leftAction = route.screen === 'home'
    ? <div className="flex items-baseline gap-3"><span className="text-2xl font-bold text-teal-900">{guestText(language, 'guest.brand')}</span><span className="text-lg text-slate-700">{text(language, 'guest.roomLabel', { room })}</span></div>
    : route.screen === 'status'
      ? <button type="button" onClick={() => navigate({ screen: 'home' })} className="min-h-11 rounded px-2 font-semibold text-teal-950 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{guestText(language, 'guest.myRequests')}</button>
      : <button type="button" onClick={() => navigate(route.screen === 'rate' ? { screen: 'status', requestId: route.requestId } : { screen: 'home' })} className="min-h-11 rounded px-2 font-semibold text-teal-950 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{guestText(language, 'guest.back')}</button>;
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b bg-white px-5 py-4">
      {leftAction}
      <LanguageSwitch language={language} onChange={onLanguageChange} />
    </header>
  );
}

function ErrorNotice({ language, error, onDismiss }: { language: GuestLanguage; error: TextKey | null; onDismiss?: () => void }) {
  if (!error) return null;
  return <p className="my-4 rounded-lg border border-red-800 bg-red-50 p-4 text-red-950" role="alert">{guestText(language, error)}{onDismiss && <button type="button" className="ml-3 min-h-11 underline" onClick={onDismiss}>{guestText(language, 'guest.back')}</button>}</p>;
}

function RequestCard({ request, language, categoryName, onOpen, onRate }: {
  request: GuestRequest;
  language: GuestLanguage;
  categoryName: string;
  onOpen: () => void;
  onRate: () => void;
}) {
  return (
    <article className="rounded-xl border border-stone-300 bg-white p-5">
      <button type="button" onClick={onOpen} className="block w-full rounded text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
        <span className="flex flex-wrap items-start justify-between gap-3">
          <span className="text-lg font-semibold text-slate-950">{categoryName}</span>
          <span className="rounded-full border px-3 py-2 font-semibold text-slate-950">{guestText(language, statusTextKey(request.status))}</span>
        </span>
        <span className="mt-2 block whitespace-pre-wrap text-slate-800">{request.description}</span>
        <span className="mt-3 block text-slate-700">{text(language, 'guest.createdTime', { time: formatTime(language, request.createdAt) })}</span>
      </button>
      {request.status === RequestStatus.DONE && <button type="button" onClick={onRate} className="mt-4 min-h-11 rounded-lg border border-slate-700 px-4 font-semibold text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{guestText(language, 'guest.rateRequest')}</button>}
    </article>
  );
}

function HomeScreen({ qrToken, room, language, navigate }: { qrToken: string; room: string; language: GuestLanguage; navigate: GuestAppProps['onNavigate'] }) {
  const [requests, setRequests] = useState<GuestRequest[]>([]);
  const [categories, setCategories] = useState<GuestCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<TextKey | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.allSettled([getGuestRequests(qrToken), getGuestCategories(language)])
      .then(([requestResult, categoryResult]) => {
        if (!active) return;
        if (requestResult.status === 'fulfilled') setRequests(requestResult.value);
        if (categoryResult.status === 'fulfilled') setCategories(categoryResult.value);
        const failure = requestResult.status === 'rejected' ? requestResult.reason : categoryResult.status === 'rejected' ? categoryResult.reason : null;
        setError(failure ? apiErrorKey(failure) : null);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [qrToken, language]);

  const categoryName = (request: GuestRequest) => categories.find((category) => category.id === request.categoryId)?.name || request.category || guestText(language, 'guest.category');
  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-5 py-8">
      <h1 className="text-3xl font-bold text-slate-950">{text(language, 'guest.welcome', { room })}</h1>
      <section>
        <p className="mb-5 text-lg text-slate-700">{guestText(language, 'guest.welcomeBody')}</p>
        <button type="button" onClick={() => navigate({ screen: 'new-request' })} className="min-h-14 w-full rounded-xl bg-teal-900 px-6 py-4 text-lg font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{guestText(language, 'guest.newRequest')}</button>
      </section>
      <section aria-labelledby="guest-requests-heading" className="space-y-4">
        <h2 id="guest-requests-heading" className="text-xl font-bold text-slate-950">{guestText(language, 'guest.myRequests')}</h2>
        <ErrorNotice language={language} error={error} />
        {loading ? <p role="status">{guestText(language, 'guest.loading')}</p> : requests.length === 0 ? <p className="rounded-lg bg-white p-5 text-slate-800">{guestText(language, 'guest.noRequests')}</p> : requests.map((request) => (
          <RequestCard key={request.id} request={request} language={language} categoryName={categoryName(request)} onOpen={() => navigate({ screen: 'status', requestId: request.id })} onRate={() => navigate({ screen: 'rate', requestId: request.id })} />
        ))}
      </section>
      <p className="text-slate-700">{guestText(language, 'guest.finishedVisibility')}</p>
    </main>
  );
}

function RequestForm({ qrToken, room, language, onCreated }: { qrToken: string; room: string; language: GuestLanguage; onCreated: (id: string) => void }) {
  const [categories, setCategories] = useState<GuestCategory[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<File | undefined>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, TextKey | undefined>>({});
  const [error, setError] = useState<TextKey | null>(null);
  const [sending, setSending] = useState(false);
  const clientRequestId = useRef(typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `guest-${Date.now()}-${Math.random().toString(36).slice(2)}`);

  useEffect(() => {
    let active = true;
    getGuestCategories(language).then((result) => { if (active) setCategories(result); }).catch((cause: unknown) => { if (active) setError(apiErrorKey(cause)); });
    return () => { active = false; };
  }, [language]);

  function choosePhoto(file?: File) {
    setFieldErrors((current) => ({ ...current, photo: undefined }));
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setPhoto(undefined);
      setFieldErrors((current) => ({ ...current, photo: 'guest.errorPhoto' }));
      return;
    }
    setPhoto(file);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
      const nextErrors: Record<string, TextKey | undefined> = {};
    if (!categoryId) nextErrors.categoryId = 'guest.errorCategory';
    const length = description.trim().length;
    if (length < 1 || length > 500) nextErrors.description = 'guest.errorDescription';
    if (photo && (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || photo.size > 5 * 1024 * 1024)) nextErrors.photo = 'guest.errorPhoto';
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      const firstInvalid = document.getElementById(Object.keys(nextErrors)[0] ?? '');
      firstInvalid?.focus();
      return;
    }

    setSending(true);
    setError(null);
    try {
      const result = await createGuestRequest(qrToken, { categoryId, description, clientRequestId: clientRequestId.current }, photo);
      onCreated(result.request.id);
    } catch (cause) {
      if (cause instanceof GuestApiError && cause.status === 400) {
        const errors: Record<string, TextKey | undefined> = {};
        if (cause.fieldErrors.categoryId) errors.categoryId = 'guest.errorCategory';
        if (cause.fieldErrors.description) errors.description = 'guest.errorDescription';
        if (cause.fieldErrors.photo) errors.photo = 'guest.errorPhoto';
        setFieldErrors(errors);
        setError(errors.categoryId || errors.description || errors.photo ? null : 'guest.errorValidation');
        const firstInvalid = document.getElementById(Object.keys(errors)[0] ?? '');
        firstInvalid?.focus();
      } else {
        setError(apiErrorKey(cause));
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-5 py-8">
      <h1 className="text-3xl font-bold text-slate-950">{guestText(language, 'guest.formTitle')}</h1>
      <p className="-mt-4 text-lg text-slate-700">{text(language, 'guest.roomLabel', { room })}</p>
      <ErrorNotice language={language} error={error} />
      <form onSubmit={submit} noValidate className="space-y-7">
        <fieldset>
          <legend className="mb-3 text-lg font-bold text-slate-950">{guestText(language, 'guest.category')} <span className="font-normal text-slate-700">{guestText(language, 'guest.required')}</span></legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {categories.map((category) => <label key={category.id} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-stone-400 bg-white p-4 text-slate-950 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2">
              <input id={categoryId ? undefined : 'categoryId'} type="radio" name="categoryId" value={category.id} checked={categoryId === category.id} onChange={() => { setCategoryId(category.id); setFieldErrors((current) => ({ ...current, categoryId: undefined })); }} />
              <span>{category.name}</span>
            </label>)}
          </div>
          {fieldErrors.categoryId && <p className="mt-2 text-red-900" role="alert">{guestText(language, fieldErrors.categoryId)}</p>}
        </fieldset>

        <div>
          <label htmlFor="description" className="mb-2 block text-lg font-bold text-slate-950">{guestText(language, 'guest.description')} <span className="font-normal text-slate-700">{guestText(language, 'guest.required')}</span></label>
          <p id="description-hint" className="mb-2 text-slate-700">{guestText(language, 'guest.descriptionHint')}</p>
          <textarea id="description" name="description" value={description} onChange={(event) => { setDescription(event.target.value); setFieldErrors((current) => ({ ...current, description: undefined })); }} maxLength={500} aria-describedby={`description-hint description-count${fieldErrors.description ? ' description-error' : ''}`} aria-invalid={Boolean(fieldErrors.description)} className="min-h-40 w-full rounded-xl border border-stone-400 bg-white p-4 text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" />
          <div className="flex justify-between gap-3">
            {fieldErrors.description ? <p id="description-error" className="text-red-900" role="alert">{guestText(language, fieldErrors.description)}</p> : <span />}
            <p id="description-count" className="text-slate-700">{text(language, 'guest.characters', { count: description.length })}</p>
          </div>
        </div>

        <div>
          <p className="mb-2 text-lg font-bold text-slate-950">{guestText(language, 'guest.photo')} <span className="font-normal text-slate-700">{guestText(language, 'guest.optional')}</span></p>
          <p id="photo-hint" className="mb-2 text-slate-700">{guestText(language, 'guest.photoHint')}</p>
          <label htmlFor="photo" className="flex min-h-14 cursor-pointer flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-stone-500 bg-white p-4 text-slate-950 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2">
            <span>{photo?.name ?? guestText(language, 'guest.choosePhoto')}</span>
            <input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby={`photo-hint${fieldErrors.photo ? ' photo-error' : ''}`} aria-invalid={Boolean(fieldErrors.photo)} onChange={(event) => choosePhoto(event.target.files?.[0])} />
          </label>
          {photo && <button type="button" onClick={() => choosePhoto(undefined)} className="mt-2 min-h-11 underline">{guestText(language, 'guest.removePhoto')}</button>}
          {fieldErrors.photo && <p id="photo-error" className="mt-2 text-red-900" role="alert">{guestText(language, fieldErrors.photo)}</p>}
        </div>

        <button type="submit" disabled={sending} className="min-h-14 w-full rounded-xl bg-teal-900 px-6 py-4 text-lg font-bold text-white disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{guestText(language, sending ? 'guest.sending' : 'guest.sendRequest')}</button>
      </form>
    </main>
  );
}

function StatusScreen({ qrToken, requestId, language, navigate }: { qrToken: string; requestId: string; language: GuestLanguage; navigate: GuestAppProps['onNavigate'] }) {
  const [request, setRequest] = useState<GuestRequest | null>(null);
  const [categories, setCategories] = useState<GuestCategory[]>([]);
  const [error, setError] = useState<TextKey | null>(null);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let active = true;
    let closeStream: (() => void) | undefined;
    Promise.all([getGuestRequest(qrToken, requestId), getGuestCategories(language)]).then(([current, categoryList]) => {
      if (!active) return;
      setRequest(current);
      setCategories(categoryList);
      closeStream = openGuestStatusStream(qrToken, (update) => {
        if (active && update.id === requestId) setRequest((old) => old ? { ...old, status: update.status } : old);
      });
    }).catch((cause: unknown) => { if (active) setError(apiErrorKey(cause)); });
    return () => { active = false; closeStream?.(); };
  }, [qrToken, requestId, language]);

  async function cancel() {
    if (!request || (request.status !== RequestStatus.CREATED && request.status !== RequestStatus.ASSIGNED)) return;
    if (!window.confirm(guestText(language, 'guest.cancelConfirm'))) return;
    setWorking(true);
    try { setRequest(await cancelGuestRequest(qrToken, requestId)); setError(null); }
    catch (cause) { setError(cause instanceof GuestApiError && cause.status === 403 ? 'guest.errorCannotCancel' : apiErrorKey(cause)); }
    finally { setWorking(false); }
  }

  if (!request && !error) return <main className="mx-auto max-w-3xl px-5 py-8" role="status">{guestText(language, 'guest.loading')}</main>;
  if (!request) return <main className="mx-auto max-w-3xl px-5 py-8"><ErrorNotice language={language} error={error} /><button type="button" onClick={() => navigate({ screen: 'home' })} className="min-h-11 underline">{guestText(language, 'guest.back')}</button></main>;

  const timeline = [
    { status: RequestStatus.CREATED, at: request.createdAt },
    { status: RequestStatus.ASSIGNED, at: request.firstAssignedAt },
    { status: RequestStatus.IN_PROGRESS, at: request.startedAt },
    { status: RequestStatus.DONE, at: request.completedAt },
  ];
  const currentStatus = request.status === RequestStatus.RATED ? RequestStatus.DONE : request.status;
  const currentIndex = timeline.findIndex((item) => item.status === currentStatus);
  const category = categories.find((item) => item.id === request.categoryId)?.name || request.category || guestText(language, 'guest.category');

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-5 py-8">
      <p className="text-lg font-semibold text-green-900" role="status">{guestText(language, 'guest.live')}</p>
      <h1 className="text-3xl font-bold text-slate-950" role="status" aria-live="polite" aria-atomic="true">{guestText(language, statusHeadlineKey(request.status))}</h1>
      <section className="rounded-xl border border-stone-300 bg-white p-5">
        <p className="text-lg font-bold">{category}</p>
        <p className="mt-2 whitespace-pre-wrap text-slate-800">{request.description}</p>
        <p className="mt-3 text-slate-700">{text(language, 'guest.requestNumber', { id: request.id })}</p>
      </section>
      <ol aria-label={guestText(language, 'guest.myRequests')} className="space-y-5 rounded-xl border border-stone-300 bg-white p-5">
        {timeline.map((item, index) => <li key={item.status} className="flex items-start gap-3">
          <span aria-hidden="true" className={`mt-1 h-6 w-6 rounded-full border-2 ${index <= currentIndex ? 'border-teal-900 bg-teal-900' : 'border-stone-400 bg-white'}`} />
          <span><span className="block font-semibold text-slate-950">{guestText(language, statusTextKey(item.status))}</span>{item.at && <span className="text-slate-700">{formatTime(language, item.at)}</span>}</span>
        </li>)}
        {request.status === RequestStatus.CANCELLED && <li className="font-semibold text-slate-950">{guestText(language, 'guest.statusCancelled')}</li>}
      </ol>
      {request.status === RequestStatus.IN_PROGRESS && <p className="rounded-xl bg-amber-100 p-4 text-amber-950">{guestText(language, 'guest.startedCannotCancel')}</p>}
      <ErrorNotice language={language} error={error} />
      {(request.status === RequestStatus.CREATED || request.status === RequestStatus.ASSIGNED) && <button type="button" disabled={working} onClick={cancel} className="min-h-12 rounded-xl border border-slate-700 bg-white px-5 font-semibold text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{guestText(language, 'guest.cancelRequest')}</button>}
      {request.status === RequestStatus.DONE && <button type="button" onClick={() => navigate({ screen: 'rate', requestId })} className="min-h-12 rounded-xl border border-slate-700 bg-white px-5 font-semibold text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{guestText(language, 'guest.rateRequest')}</button>}
      <button type="button" onClick={() => navigate({ screen: 'new-request' })} className="min-h-12 w-full rounded-xl border border-slate-700 bg-white px-5 font-semibold text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{guestText(language, 'guest.newRequest')}</button>
    </main>
  );
}

function RatingScreen({ qrToken, requestId, language, navigate }: { qrToken: string; requestId: string; language: GuestLanguage; navigate: GuestAppProps['onNavigate'] }) {
  const [request, setRequest] = useState<GuestRequest | null>(null);
  const [categories, setCategories] = useState<GuestCategory[]>([]);
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<TextKey | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([getGuestRequest(qrToken, requestId), getGuestCategories(language)]).then(([result, categoryList]) => { if (active) { setRequest(result); setCategories(categoryList); } }).catch((cause: unknown) => { if (active) setError(apiErrorKey(cause)); });
    return () => { active = false; };
  }, [qrToken, requestId, language]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!score) { setError('guest.errorRating'); return; }
    setSending(true);
    try { setRequest(await rateGuestRequest(qrToken, requestId, score, comment || undefined)); setError(null); }
    catch (cause) { setError(cause instanceof GuestApiError && (cause.status === 400 || cause.status === 403) ? 'guest.errorRating' : apiErrorKey(cause)); }
    finally { setSending(false); }
  }

  if (!request && !error) return <main className="mx-auto max-w-3xl px-5 py-8" role="status">{guestText(language, 'guest.loading')}</main>;
  if (error && !request) return <main className="mx-auto max-w-3xl px-5 py-8"><ErrorNotice language={language} error={error} /><button type="button" onClick={() => navigate({ screen: 'home' })} className="min-h-11 underline">{guestText(language, 'guest.back')}</button></main>;
  if (!request) return null;
  if (request?.status === RequestStatus.RATED) return <main className="mx-auto max-w-3xl space-y-5 px-5 py-8"><p className="text-lg font-semibold text-green-900" role="status">{guestText(language, 'guest.ratingSent')}</p><button type="button" onClick={() => navigate({ screen: 'status', requestId })} className="min-h-11 underline">{guestText(language, 'guest.back')}</button></main>;
  if (request && request.status !== RequestStatus.DONE) return <main className="mx-auto max-w-3xl space-y-5 px-5 py-8"><ErrorNotice language={language} error="guest.errorCannotRate" /><button type="button" onClick={() => navigate({ screen: 'status', requestId })} className="min-h-11 underline">{guestText(language, 'guest.back')}</button></main>;

  const category = categories.find((item) => item.id === request?.categoryId)?.name || request?.category || guestText(language, 'guest.category');

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-5 py-8">
      <section className="flex items-center gap-4" aria-label={guestText(language, 'guest.ratingDoneHeadline')}>
        <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-green-100 text-3xl font-bold text-green-900">✓</span>
        <div>
          <h1 className="text-3xl font-bold text-slate-950">{guestText(language, 'guest.ratingDoneHeadline')}</h1>
          {request.completedAt && <p className="mt-1 text-lg text-slate-700">{text(language, 'guest.ratingDoneSummary', { time: formatTime(language, request.completedAt) })}</p>}
        </div>
      </section>
      <section className="rounded-xl border border-stone-300 bg-white p-5"><p className="font-semibold">{category}</p><p className="mt-2 whitespace-pre-wrap text-slate-800">{request?.description}</p><p className="mt-3 text-slate-700">{guestText(language, statusTextKey(request?.status ?? RequestStatus.DONE))}</p></section>
      <form onSubmit={submit} className="space-y-6">
        <fieldset>
          <legend className="mb-3 text-2xl font-bold text-slate-950">{guestText(language, 'guest.ratingTitle')}</legend>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((value) => <label key={value} className={`flex min-h-16 cursor-pointer flex-col items-center justify-center rounded-lg border px-2 text-center font-semibold focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-teal-900 ${score === value ? 'border-teal-900 bg-teal-50 text-teal-950' : 'border-stone-400 bg-white text-slate-900'}`}>
              <input className="sr-only" type="radio" name="rating" value={value} checked={score === value} onChange={() => { setScore(value); setError(null); }} aria-label={text(language, 'guest.ratingLabel', { score: value })} />
              <span aria-hidden="true">{value} ★</span>
            </label>)}
          </div>
          <p className="mt-2 flex justify-between text-sm text-slate-700"><span>{guestText(language, 'guest.ratingLow')}</span><span>{guestText(language, 'guest.ratingHigh')}</span></p>
        </fieldset>
        <div>
          <label htmlFor="rating-comment" className="mb-2 block text-lg font-bold text-slate-950">{guestText(language, 'guest.comment')} <span className="font-normal text-slate-700">{guestText(language, 'guest.optional')}</span></label>
          <textarea id="rating-comment" value={comment} maxLength={500} onChange={(event) => setComment(event.target.value)} className="min-h-28 w-full rounded-xl border border-stone-400 bg-white p-4 text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" />
        </div>
        <p className="text-slate-700">{guestText(language, 'guest.ratingWindow')}</p>
        <ErrorNotice language={language} error={error} />
        <button type="submit" disabled={sending} className="min-h-14 w-full rounded-xl bg-teal-900 px-6 py-4 text-lg font-bold text-white disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{guestText(language, sending ? 'guest.sending' : 'guest.sendRating')}</button>
      </form>
    </main>
  );
}

export function GuestApp({ qrToken, route, onNavigate }: GuestAppProps) {
  const { language, setLanguage } = useGuestLanguage();
  const [access, setAccess] = useState<'loading' | 'valid' | 'invalid' | 'error'>('loading');
  const [room, setRoom] = useState<string | null>(null);
  const [resolveAttempt, setResolveAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setAccess('loading');
    resolveGuestRoom(qrToken).then((result) => { if (active) { setRoom(result.room); setAccess('valid'); } }).catch((cause: unknown) => {
      if (!active) return;
      setAccess(cause instanceof GuestApiError && cause.status === 401 ? 'invalid' : 'error');
    });
    return () => { active = false; };
  }, [qrToken, resolveAttempt]);

  if (access === 'loading') return <div className="min-h-screen bg-stone-100 text-slate-950"><LanguageOnlyHeader language={language} onLanguageChange={setLanguage} /><main className="mx-auto max-w-3xl px-5 py-8" role="status">{guestText(language, 'guest.loading')}</main></div>;
  if (access === 'invalid') return <div className="min-h-screen bg-stone-100 text-slate-950"><LanguageOnlyHeader language={language} onLanguageChange={setLanguage} /><main className="mx-auto max-w-3xl px-5 py-10" role="alert"><h1 className="text-3xl font-bold text-slate-950">{guestText(language, 'guest.invalidTitle')}</h1><p className="mt-3 text-slate-800">{guestText(language, 'guest.invalidBody')}</p></main></div>;
  if (access === 'error') return <div className="min-h-screen bg-stone-100 text-slate-950"><LanguageOnlyHeader language={language} onLanguageChange={setLanguage} /><main className="mx-auto max-w-3xl px-5 py-10" role="alert"><h1 className="text-2xl font-bold text-slate-950">{guestText(language, 'guest.errorNetwork')}</h1><button type="button" onClick={() => setResolveAttempt((attempt) => attempt + 1)} className="mt-4 min-h-11 underline">{guestText(language, 'guest.back')}</button></main></div>;
  if (room === null) return null;

  return (
    <div className="min-h-screen bg-stone-100 text-slate-950">
      <GuestHeader route={route} room={room} language={language} onLanguageChange={setLanguage} navigate={onNavigate} />
      {route.screen === 'home' && <HomeScreen key={`${qrToken}-${language}`} qrToken={qrToken} room={room} language={language} navigate={onNavigate} />}
      {route.screen === 'new-request' && <RequestForm key={`${qrToken}-${route.screen}`} qrToken={qrToken} room={room} language={language} onCreated={(requestId) => onNavigate({ screen: 'status', requestId })} />}
      {route.screen === 'status' && <StatusScreen key={`${qrToken}-${route.requestId}`} qrToken={qrToken} requestId={route.requestId} language={language} navigate={onNavigate} />}
      {route.screen === 'rate' && <RatingScreen key={`${qrToken}-${route.requestId}`} qrToken={qrToken} requestId={route.requestId} language={language} navigate={onNavigate} />}
    </div>
  );
}

import { RealtimeEvent, RequestStatus } from '@qrest/shared';
import { GuestApiError, type GuestCategory, type GuestLanguage, type GuestRequest, type GuestRequestInput } from './types';

const apiBase = import.meta.env.VITE_API_URL ?? '';
const useMocks = import.meta.env.VITE_USE_MOCKS === 'true';

type CreateResult = { request: GuestRequest; httpStatus: 200 | 201 };
type CategoryResponse = { categories: GuestCategory[] };
type RequestListResponse = { requests: GuestRequest[] };

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBase}${path}`, init);
  } catch {
    throw new GuestApiError('network', 0, 'NETWORK_ERROR');
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const fields = body.errors && typeof body.errors === 'object' ? body.errors : {};
    throw new GuestApiError(body.message ?? body.code ?? 'request_failed', response.status, body.code, fields);
  }
  return body as T;
}

export async function resolveGuestRoom(qrToken: string): Promise<{ room: string }> {
  if (useMocks) return import('./mock').then((mock) => mock.resolveGuestRoom(qrToken));
  return requestJson(`/g/${encodeURIComponent(qrToken)}/resolve`);
}

export async function getGuestCategories(language: GuestLanguage): Promise<GuestCategory[]> {
  if (useMocks) return import('./mock').then((mock) => mock.getGuestCategories(language));
  const result = await requestJson<CategoryResponse>(`/categories?lang=${language}`);
  return result.categories.filter((category) => category.active !== false).map((category) => ({
    ...category,
    name: category.name || (language === 'tr' ? category.nameTR : category.nameEN) || '',
  }));
}

export async function getGuestRequests(qrToken: string): Promise<GuestRequest[]> {
  if (useMocks) return import('./mock').then((mock) => mock.getGuestRequests(qrToken));
  const result = await requestJson<RequestListResponse>(`/g/${encodeURIComponent(qrToken)}/requests`);
  return result.requests;
}

export async function getGuestRequest(qrToken: string, requestId: string): Promise<GuestRequest> {
  if (useMocks) return import('./mock').then((mock) => mock.getGuestRequest(qrToken, requestId));
  return requestJson(`/g/${encodeURIComponent(qrToken)}/requests/${encodeURIComponent(requestId)}`);
}

export async function createGuestRequest(qrToken: string, input: GuestRequestInput, photo?: File): Promise<CreateResult> {
  if (useMocks) return import('./mock').then((mock) => mock.createGuestRequest(qrToken, input, photo));

  if (photo) {
    const form = new FormData();
    form.set('categoryId', input.categoryId);
    form.set('description', input.description);
    form.set('clientRequestId', input.clientRequestId);
    form.set('photo', photo);
    let response: Response;
    try {
      response = await fetch(`${apiBase}/g/${encodeURIComponent(qrToken)}/requests`, { method: 'POST', body: form });
    } catch {
      throw new GuestApiError('network', 0, 'NETWORK_ERROR');
    }
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new GuestApiError(body.message ?? body.code ?? 'request_failed', response.status, body.code, body.errors ?? {});
    return { request: body as GuestRequest, httpStatus: response.status === 200 ? 200 : 201 };
  }

  let response: Response;
  try {
    response = await fetch(`${apiBase}/g/${encodeURIComponent(qrToken)}/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  } catch {
    throw new GuestApiError('network', 0, 'NETWORK_ERROR');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new GuestApiError(body.message ?? body.code ?? 'request_failed', response.status, body.code, body.errors ?? {});
  return { request: body as GuestRequest, httpStatus: response.status === 200 ? 200 : 201 };
}

export async function cancelGuestRequest(qrToken: string, requestId: string): Promise<GuestRequest> {
  if (useMocks) return import('./mock').then((mock) => mock.cancelGuestRequest(qrToken, requestId));
  return requestJson(`/g/${encodeURIComponent(qrToken)}/requests/${encodeURIComponent(requestId)}/cancel`, { method: 'POST' });
}

export async function rateGuestRequest(qrToken: string, requestId: string, score: number, comment?: string): Promise<GuestRequest> {
  if (useMocks) return import('./mock').then((mock) => mock.rateGuestRequest(qrToken, requestId, score, comment));
  return requestJson(`/g/${encodeURIComponent(qrToken)}/requests/${encodeURIComponent(requestId)}/rate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ score, comment }),
  });
}

export function openGuestStatusStream(qrToken: string, onUpdate: (update: { id: string; status: GuestRequest['status'] }) => void): () => void {
  if (useMocks) {
    let cleanup: (() => void) | undefined;
    let closed = false;
    void import('./mock').then((mock) => {
      if (!closed) cleanup = mock.openGuestStatusStream(qrToken, onUpdate);
    });
    return () => {
      closed = true;
      cleanup?.();
    };
  }
  const stream = new EventSource(`${apiBase}/g/${encodeURIComponent(qrToken)}/stream`);
  const handler = (event: MessageEvent<string>) => {
    try {
      const update = JSON.parse(event.data) as { id?: string; status?: GuestRequest['status'] };
      if (update.id && update.status && Object.values(RequestStatus).includes(update.status)) {
        onUpdate({ id: update.id, status: update.status });
      }
    } catch {
      // Ignore malformed SSE data; the next valid event can still update the view.
    }
  };
  stream.addEventListener(RealtimeEvent.REQUEST_UPDATED, handler as EventListener);
  return () => stream.close();
}

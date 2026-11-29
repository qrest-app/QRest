import { ApiErrorCode, RealtimeEvent, RequestStatus } from '@qrest/shared';
import { GuestApiError, type GuestCategory, type GuestLanguage, type GuestRequest, type GuestRequestInput, type GuestStreamConnection } from './types';

const apiBase = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
const useMocks = import.meta.env.VITE_USE_MOCKS === 'true';

type CreateResult = { request: GuestRequest; httpStatus: 200 | 201 };
type CategoryResponse = { categories: GuestCategory[] };
type RequestListResponse = { requests: GuestRequest[] };
type JsonResponse<T> = { body: T; status: number };

function apiUrl(path: string): string {
  if (!apiBase) {
    throw new GuestApiError('API_URL_NOT_CONFIGURED', 0, 'API_URL_NOT_CONFIGURED');
  }
  if (typeof window !== 'undefined') {
    let configuredUrl: URL;
    try { configuredUrl = new URL(apiBase, window.location.origin); }
    catch { throw new GuestApiError('API_URL_INVALID', 0, 'API_URL_INVALID'); }
    if (configuredUrl.origin === window.location.origin && configuredUrl.pathname === '/') {
      throw new GuestApiError('API_URL_MUST_BE_SEPARATE', 0, 'API_URL_MUST_BE_SEPARATE');
    }
  }
  return `${apiBase}${path}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalidResponse(status: number): GuestApiError {
  return new GuestApiError('invalid_api_response', status, 'INVALID_API_RESPONSE');
}

function isGuestRequest(value: unknown): value is GuestRequest {
  if (!isRecord(value)) return false;
  return typeof value.id === 'string'
    && typeof value.categoryId === 'string'
    && typeof value.description === 'string'
    && typeof value.status === 'string'
    && Object.values(RequestStatus).includes(value.status as GuestRequest['status'])
    && typeof value.createdAt === 'string';
}

function isGuestCategory(value: unknown): value is GuestCategory {
  if (!isRecord(value) || typeof value.id !== 'string') return false;
  return (value.name === undefined || typeof value.name === 'string')
    && (value.nameTR === undefined || typeof value.nameTR === 'string')
    && (value.nameEN === undefined || typeof value.nameEN === 'string')
    && (value.active === undefined || typeof value.active === 'boolean');
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<JsonResponse<T>> {
  const url = apiUrl(path);
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new GuestApiError('network', 0, 'NETWORK_ERROR');
  }

  const parsed: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const payload = isRecord(parsed) ? parsed : {};
    const fields = isRecord(payload.errors) ? payload.errors : {};
    throw new GuestApiError(
      typeof payload.message === 'string' ? payload.message : typeof payload.code === 'string' ? payload.code : 'request_failed',
      response.status,
      typeof payload.code === 'string' ? payload.code : undefined,
      fields,
    );
  }
  if (!isRecord(parsed)) throw invalidResponse(response.status);
  return { body: parsed as T, status: response.status };
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  return (await fetchJson<T>(path, init)).body;
}

/** Resolve the API's private photo URL against the API origin for the guest's room. */
export function guestPhotoHref(photoUrl?: string | null): string | null {
  if (!photoUrl || photoUrl.startsWith('mock:')) return null;
  if (/^https?:\/\//i.test(photoUrl)) return photoUrl;
  if (!apiBase) return null;
  return `${apiBase}${photoUrl.startsWith('/') ? '' : '/'}${photoUrl}`;
}

export async function resolveGuestRoom(qrToken: string): Promise<{ room: string }> {
  if (useMocks) return import('./mock').then((mock) => mock.resolveGuestRoom(qrToken));
  const result = await requestJson<{ room?: unknown }>(`/g/${encodeURIComponent(qrToken)}/resolve`);
  if (typeof result.room !== 'string' || !result.room) throw invalidResponse(200);
  return { room: result.room };
}

export async function getGuestCategories(language: GuestLanguage): Promise<GuestCategory[]> {
  if (useMocks) return import('./mock').then((mock) => mock.getGuestCategories(language));
  const result = await requestJson<CategoryResponse>(`/categories?lang=${language}`);
  if (!Array.isArray(result.categories) || !result.categories.every(isGuestCategory)) throw invalidResponse(200);
  return result.categories.filter((category) => category.active !== false).map((category) => ({
    ...category,
    name: category.name || (language === 'tr' ? category.nameTR : category.nameEN) || '',
  }));
}

export async function getGuestRequests(qrToken: string): Promise<GuestRequest[]> {
  if (useMocks) return import('./mock').then((mock) => mock.getGuestRequests(qrToken));
  const result = await requestJson<RequestListResponse>(`/g/${encodeURIComponent(qrToken)}/requests`);
  if (!Array.isArray(result.requests) || !result.requests.every(isGuestRequest)) throw invalidResponse(200);
  return result.requests;
}

export async function getGuestRequest(qrToken: string, requestId: string): Promise<GuestRequest> {
  if (useMocks) return import('./mock').then((mock) => mock.getGuestRequest(qrToken, requestId));
  const result = await requestJson<unknown>(`/g/${encodeURIComponent(qrToken)}/requests/${encodeURIComponent(requestId)}`);
  if (!isGuestRequest(result)) throw invalidResponse(200);
  return result;
}

export async function createGuestRequest(qrToken: string, input: GuestRequestInput, photo?: File): Promise<CreateResult> {
  if (useMocks) return import('./mock').then((mock) => mock.createGuestRequest(qrToken, input, photo));

  const path = `/g/${encodeURIComponent(qrToken)}/requests`;
  let init: RequestInit;
  if (photo) {
    const form = new FormData();
    form.set('categoryId', input.categoryId);
    form.set('description', input.description);
    form.set('clientRequestId', input.clientRequestId);
    form.set('photo', photo);
    init = { method: 'POST', body: form };
  } else {
    init = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    };
  }

  const result = await fetchJson<unknown>(path, init);
  if ((result.status !== 200 && result.status !== 201) || !isGuestRequest(result.body)) throw invalidResponse(result.status);
  return { request: result.body, httpStatus: result.status };
}

export async function cancelGuestRequest(qrToken: string, requestId: string): Promise<GuestRequest> {
  if (useMocks) return import('./mock').then((mock) => mock.cancelGuestRequest(qrToken, requestId));
  const result = await requestJson<unknown>(`/g/${encodeURIComponent(qrToken)}/requests/${encodeURIComponent(requestId)}/cancel`, { method: 'POST' });
  if (!isGuestRequest(result)) throw invalidResponse(200);
  return result;
}

export async function rateGuestRequest(qrToken: string, requestId: string, score: number, comment?: string): Promise<GuestRequest> {
  if (useMocks) return import('./mock').then((mock) => mock.rateGuestRequest(qrToken, requestId, score, comment));
  const result = await requestJson<unknown>(`/g/${encodeURIComponent(qrToken)}/requests/${encodeURIComponent(requestId)}/rate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ score, comment }),
  });
  if (!isGuestRequest(result)) throw invalidResponse(200);
  return result;
}

export function openGuestStatusStream(
  qrToken: string,
  requestId: string,
  onUpdate: (update: { id: string; status: GuestRequest['status'] }) => void,
  onOpen: () => void,
  onConnectionChange: (connection: GuestStreamConnection) => void,
): () => void {
  if (useMocks) {
    let cleanup: (() => void) | undefined;
    let closed = false;
    onConnectionChange('connecting');
    void import('./mock').then((mock) => {
      if (!closed) cleanup = mock.openGuestStatusStream(qrToken, requestId, onUpdate, onOpen, onConnectionChange);
    });
    return () => {
      closed = true;
      cleanup?.();
    };
  }

  const stream = new EventSource(apiUrl(`/g/${encodeURIComponent(qrToken)}/stream`));
  onConnectionChange('connecting');
  stream.onopen = () => {
    onConnectionChange('live');
    onOpen();
  };
  stream.onerror = () => {
    // EventSource retries by itself only after a network drop. An HTTP error, such
    // as 401 for an invalid or deactivated room (US-RT-05 5.2), closes it for good.
    onConnectionChange(stream.readyState === EventSource.CLOSED ? 'closed' : 'reconnecting');
  };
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

import { RealtimeEvent, RequestStatus } from '@qrest/shared';
import { GuestApiError, type GuestCategory, type GuestLanguage, type GuestRequest, type GuestRequestInput } from './types';

const apiBase = import.meta.env.VITE_API_URL ?? '';
const useMocks = import.meta.env.VITE_USE_MOCKS !== 'false';

type CreateResult = { request: GuestRequest; httpStatus: 200 | 201 };
type CategoryResponse = { categories: GuestCategory[] };
type RequestListResponse = { requests: GuestRequest[] };

const mockCategories: GuestCategory[] = [
  { id: '7cb4db88-5b1e-4bd5-93f9-e4f0d134a001', nameTR: 'Kat hizmetleri', nameEN: 'Housekeeping', active: true },
  { id: '7cb4db88-5b1e-4bd5-93f9-e4f0d134a002', nameTR: 'Teknik', nameEN: 'Technical', active: true },
  { id: '7cb4db88-5b1e-4bd5-93f9-e4f0d134a003', nameTR: 'Oda servisi', nameEN: 'Room service', active: true },
];

const mockRequestsByToken = new Map<string, Map<string, GuestRequest>>();
const mockIdempotency = new Map<string, string>();
const mockRequestOwners = new Map<string, string>();

function mockRequest(id: string, categoryId: string, description: string, status: GuestRequest['status'], hoursAgo: number): GuestRequest {
  return {
    id,
    categoryId,
    categoryName: mockCategories.find((category) => category.id === categoryId)?.nameEN,
    description,
    status,
    createdAt: new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString(),
    firstAssignedAt: status === RequestStatus.ASSIGNED || status === RequestStatus.IN_PROGRESS || status === RequestStatus.DONE || status === RequestStatus.RATED ? new Date(Date.now() - (hoursAgo - 0.1) * 60 * 60 * 1000).toISOString() : null,
    startedAt: status === RequestStatus.IN_PROGRESS || status === RequestStatus.DONE || status === RequestStatus.RATED ? new Date(Date.now() - (hoursAgo - 0.08) * 60 * 60 * 1000).toISOString() : null,
    completedAt: status === RequestStatus.DONE || status === RequestStatus.RATED ? new Date(Date.now() - (hoursAgo - 0.05) * 60 * 60 * 1000).toISOString() : null,
  };
}

function requestsForToken(qrToken: string) {
  let requests = mockRequestsByToken.get(qrToken);
  if (!requests) {
    const tokenHash = Array.from(qrToken).reduce((hash, character) => Math.imul(hash ^ character.charCodeAt(0), 16777619), 2166136261) >>> 0;
    const prefix = tokenHash.toString(36);
    const progressId = `mock-${prefix}-progress`;
    const doneId = `mock-${prefix}-done`;
    const createdId = `mock-${prefix}-created`;
    requests = new Map([
      [progressId, mockRequest(progressId, mockCategories[1].id, 'The bathroom tap is leaking', RequestStatus.IN_PROGRESS, 0.5)],
      [doneId, mockRequest(doneId, mockCategories[0].id, 'Two extra towels, please', RequestStatus.DONE, 0.2)],
      [createdId, mockRequest(createdId, mockCategories[2].id, 'Breakfast for two at 8:00 tomorrow', RequestStatus.CREATED, 0.1)],
    ]);
    for (const id of requests.keys()) mockRequestOwners.set(id, qrToken);
    mockRequestsByToken.set(qrToken, requests);
  }
  return requests;
}

function finishedWithinVisibilityWindow(request: GuestRequest) {
  const finishedAt = request.status === RequestStatus.CANCELLED ? request.cancelledAt : request.completedAt;
  return !finishedAt || Date.now() - new Date(finishedAt).getTime() <= 24 * 60 * 60 * 1000;
}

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

export async function resolveGuestRoom(qrToken: string): Promise<{ room: number }> {
  if (useMocks) {
    await Promise.resolve();
    if (!qrToken || qrToken.toLowerCase().includes('invalid') || qrToken.toLowerCase().includes('inactive')) {
      throw new GuestApiError('invalid_token', 401, 'INVALID_QR_TOKEN');
    }
    return { room: 101 };
  }
  return requestJson(`/g/${encodeURIComponent(qrToken)}/resolve`);
}

export async function getGuestCategories(language: GuestLanguage): Promise<GuestCategory[]> {
  if (useMocks) return mockCategories.filter((category) => category.active !== false).map((category) => ({
    ...category,
    name: language === 'tr' ? category.nameTR ?? '' : category.nameEN ?? '',
  }));
  const result = await requestJson<CategoryResponse>(`/categories?lang=${language}`);
  return result.categories.filter((category) => category.active !== false).map((category) => ({
    ...category,
    name: category.name || (language === 'tr' ? category.nameTR : category.nameEN) || '',
  }));
}

export async function getGuestRequests(qrToken: string): Promise<GuestRequest[]> {
  if (useMocks) return [...requestsForToken(qrToken).values()].filter(finishedWithinVisibilityWindow);
  const result = await requestJson<RequestListResponse>(`/g/${encodeURIComponent(qrToken)}/requests`);
  return result.requests;
}

export async function getGuestRequest(qrToken: string, requestId: string): Promise<GuestRequest> {
  if (useMocks) {
    const request = requestsForToken(qrToken).get(requestId);
    if (!request) throw new GuestApiError('request_not_found', mockRequestOwners.has(requestId) ? 403 : 404, mockRequestOwners.has(requestId) ? 'FORBIDDEN' : 'NOT_FOUND');
    if (!finishedWithinVisibilityWindow(request)) throw new GuestApiError('request_forbidden', 403, 'FORBIDDEN');
    return request;
  }
  return requestJson(`/g/${encodeURIComponent(qrToken)}/requests/${encodeURIComponent(requestId)}`);
}

export async function createGuestRequest(qrToken: string, input: GuestRequestInput, photo?: File): Promise<CreateResult> {
  if (useMocks) {
    if (!input.categoryId) throw new GuestApiError('validation', 400, 'VALIDATION_ERROR', { categoryId: 'required' });
    if (input.description.trim().length < 1 || input.description.trim().length > 500) {
      throw new GuestApiError('validation', 400, 'VALIDATION_ERROR', { description: 'invalid' });
    }
    if (photo && (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || photo.size > 5 * 1024 * 1024)) {
      throw new GuestApiError('validation', 400, 'VALIDATION_ERROR', { photo: 'invalid' });
    }
    const key = `${qrToken}:${input.clientRequestId}`;
    const duplicateId = mockIdempotency.get(key);
    if (duplicateId) return { request: requestsForToken(qrToken).get(duplicateId)!, httpStatus: 200 };
    const category = mockCategories.find((item) => item.id === input.categoryId && item.active !== false);
    if (!category) throw new GuestApiError('validation', 400, 'VALIDATION_ERROR', { categoryId: 'invalid' });
    const request: GuestRequest = {
      id: `mock-${crypto.randomUUID()}`,
      categoryId: category.id,
      categoryName: category.nameEN,
      description: input.description,
      status: RequestStatus.CREATED,
      createdAt: new Date().toISOString(),
      photoUrl: photo ? 'mock://private-photo' : null,
    };
    requestsForToken(qrToken).set(request.id, request);
    mockRequestOwners.set(request.id, qrToken);
    mockIdempotency.set(key, request.id);
    return { request, httpStatus: 201 };
  }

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
  if (useMocks) {
    const request = requestsForToken(qrToken).get(requestId);
    if (!request) throw new GuestApiError('request_not_found', mockRequestOwners.has(requestId) ? 403 : 404, mockRequestOwners.has(requestId) ? 'FORBIDDEN' : 'NOT_FOUND');
    if (request.status !== RequestStatus.CREATED && request.status !== RequestStatus.ASSIGNED) {
      throw new GuestApiError('cannot_cancel', 403, 'CANNOT_CANCEL');
    }
    const updated = { ...request, status: RequestStatus.CANCELLED, cancelledAt: new Date().toISOString() };
    requestsForToken(qrToken).set(requestId, updated);
    return updated;
  }
  return requestJson(`/g/${encodeURIComponent(qrToken)}/requests/${encodeURIComponent(requestId)}/cancel`, { method: 'POST' });
}

export async function rateGuestRequest(qrToken: string, requestId: string, score: number, comment?: string): Promise<GuestRequest> {
  if (useMocks) {
    const request = requestsForToken(qrToken).get(requestId);
    if (!request) throw new GuestApiError('request_not_found', mockRequestOwners.has(requestId) ? 403 : 404, mockRequestOwners.has(requestId) ? 'FORBIDDEN' : 'NOT_FOUND');
    if (request.status !== RequestStatus.DONE) throw new GuestApiError('cannot_rate', 409, 'INVALID_STATUS');
    if (!request.completedAt || !finishedWithinVisibilityWindow(request)) throw new GuestApiError('request_forbidden', 403, 'FORBIDDEN');
    if (score < 1 || score > 5) throw new GuestApiError('validation', 400, 'VALIDATION_ERROR', { rating: 'invalid' });
    const updated = { ...request, status: RequestStatus.RATED, rating: score, comment };
    requestsForToken(qrToken).set(requestId, updated);
    return updated;
  }
  return requestJson(`/g/${encodeURIComponent(qrToken)}/requests/${encodeURIComponent(requestId)}/rate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ score, comment }),
  });
}

export function openGuestStatusStream(qrToken: string, onUpdate: (update: { id: string; status: GuestRequest['status'] }) => void): () => void {
  if (useMocks) return () => undefined;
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

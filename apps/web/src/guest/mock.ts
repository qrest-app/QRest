import { ApiErrorCode, FieldErrorCode, RequestStatus } from '@qrest/shared';
import { GuestApiError, type GuestCategory, type GuestLanguage, type GuestRequest, type GuestRequestInput, type GuestStreamConnection } from './types';

type CreateResult = { request: GuestRequest; httpStatus: 200 | 201 };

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
    category: mockCategories.find((category) => category.id === categoryId)?.nameEN,
    description,
    status,
    createdAt: new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString(),
    firstAssignedAt: status === RequestStatus.ASSIGNED || status === RequestStatus.IN_PROGRESS || status === RequestStatus.DONE || status === RequestStatus.RATED ? new Date(Date.now() - hoursAgo * 0.8 * 60 * 60 * 1000).toISOString() : null,
    startedAt: status === RequestStatus.IN_PROGRESS || status === RequestStatus.DONE || status === RequestStatus.RATED ? new Date(Date.now() - hoursAgo * 0.5 * 60 * 60 * 1000).toISOString() : null,
    completedAt: status === RequestStatus.DONE || status === RequestStatus.RATED ? new Date(Date.now() - hoursAgo * 0.25 * 60 * 60 * 1000).toISOString() : null,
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

export async function resolveGuestRoom(qrToken: string): Promise<{ room: string }> {
  await Promise.resolve();
  if (!qrToken || qrToken.toLowerCase().includes('invalid') || qrToken.toLowerCase().includes('inactive')) {
    throw new GuestApiError('invalid_token', 401, ApiErrorCode.QR_TOKEN_INVALID);
  }
  return { room: '101' };
}

export async function getGuestCategories(language: GuestLanguage): Promise<GuestCategory[]> {
  return mockCategories.filter((category) => category.active !== false).map((category) => ({
    ...category,
    name: language === 'tr' ? category.nameTR ?? '' : category.nameEN ?? '',
  }));
}

export async function getGuestRequests(qrToken: string): Promise<GuestRequest[]> {
  return [...requestsForToken(qrToken).values()].filter(finishedWithinVisibilityWindow);
}

export async function getGuestRequest(qrToken: string, requestId: string): Promise<GuestRequest> {
  const request = requestsForToken(qrToken).get(requestId);
  if (!request) throw new GuestApiError('request_not_found', mockRequestOwners.has(requestId) ? 403 : 404, mockRequestOwners.has(requestId) ? ApiErrorCode.REQUEST_NOT_VISIBLE : ApiErrorCode.NOT_FOUND);
  if (!finishedWithinVisibilityWindow(request)) throw new GuestApiError('request_forbidden', 403, ApiErrorCode.REQUEST_NOT_VISIBLE);
  return request;
}

export async function createGuestRequest(qrToken: string, input: GuestRequestInput, photo?: File): Promise<CreateResult> {
  if (!input.categoryId) throw new GuestApiError('validation', 400, ApiErrorCode.VALIDATION_FAILED, { categoryId: FieldErrorCode.REQUIRED });
  if (input.description.trim().length < 1 || input.description.trim().length > 500) {
    throw new GuestApiError('validation', 400, ApiErrorCode.VALIDATION_FAILED, { description: FieldErrorCode.INVALID });
  }
  if (photo && (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || photo.size > 5 * 1024 * 1024)) {
    throw new GuestApiError('validation', 400, ApiErrorCode.VALIDATION_FAILED, { photo: FieldErrorCode.INVALID });
  }
  const key = `${qrToken}:${input.clientRequestId}`;
  const duplicateId = mockIdempotency.get(key);
  if (duplicateId) return { request: requestsForToken(qrToken).get(duplicateId)!, httpStatus: 200 };
  const category = mockCategories.find((item) => item.id === input.categoryId && item.active !== false);
  if (!category) throw new GuestApiError('validation', 400, ApiErrorCode.VALIDATION_FAILED, { categoryId: FieldErrorCode.UNKNOWN_CATEGORY });
  const request: GuestRequest = {
    id: `mock-${crypto.randomUUID()}`,
    categoryId: category.id,
    category: category.nameEN,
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

export async function cancelGuestRequest(qrToken: string, requestId: string): Promise<GuestRequest> {
  const request = requestsForToken(qrToken).get(requestId);
  if (!request) throw new GuestApiError('request_not_found', mockRequestOwners.has(requestId) ? 403 : 404, mockRequestOwners.has(requestId) ? ApiErrorCode.REQUEST_NOT_VISIBLE : ApiErrorCode.NOT_FOUND);
  if (request.status !== RequestStatus.CREATED && request.status !== RequestStatus.ASSIGNED) {
    throw new GuestApiError('cannot_cancel', 403, ApiErrorCode.ACTOR_NOT_ALLOWED);
  }
  const updated = { ...request, status: RequestStatus.CANCELLED, cancelledAt: new Date().toISOString() };
  requestsForToken(qrToken).set(requestId, updated);
  return updated;
}

export async function rateGuestRequest(qrToken: string, requestId: string, score: number, comment?: string): Promise<GuestRequest> {
  const request = requestsForToken(qrToken).get(requestId);
  if (!request) throw new GuestApiError('request_not_found', mockRequestOwners.has(requestId) ? 403 : 404, mockRequestOwners.has(requestId) ? ApiErrorCode.REQUEST_NOT_VISIBLE : ApiErrorCode.NOT_FOUND);
  if (request.status !== RequestStatus.DONE) throw new GuestApiError('cannot_rate', 409, ApiErrorCode.INVALID_TRANSITION);
  if (!request.completedAt || !finishedWithinVisibilityWindow(request)) throw new GuestApiError('request_forbidden', 403, ApiErrorCode.REQUEST_NOT_VISIBLE);
  if (score < 1 || score > 5) throw new GuestApiError('validation', 400, ApiErrorCode.VALIDATION_FAILED, { rating: FieldErrorCode.INVALID });
  const updated = { ...request, status: RequestStatus.RATED, rating: score, comment };
  requestsForToken(qrToken).set(requestId, updated);
  return updated;
}

export function openGuestStatusStream(
  qrToken: string,
  requestId: string,
  onUpdate: (update: { id: string; status: GuestRequest['status'] }) => void,
  onOpen: () => void,
  onConnectionChange: (connection: GuestStreamConnection) => void,
): () => void {
  onConnectionChange('live');
  onOpen();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const advanceRequest = () => {
    const requests = requestsForToken(qrToken);
    const request = requests.get(requestId);
    if (!request || (request.status !== RequestStatus.CREATED && request.status !== RequestStatus.ASSIGNED && request.status !== RequestStatus.IN_PROGRESS)) return;

    const now = new Date().toISOString();
    const updated: GuestRequest = request.status === RequestStatus.CREATED
      ? { ...request, status: RequestStatus.ASSIGNED, firstAssignedAt: now }
      : request.status === RequestStatus.ASSIGNED
        ? { ...request, status: RequestStatus.IN_PROGRESS, startedAt: now }
        : { ...request, status: RequestStatus.DONE, completedAt: now };
    requests.set(updated.id, updated);
    onUpdate({ id: updated.id, status: updated.status });
    if (updated.status !== RequestStatus.DONE) timer = setTimeout(advanceRequest, 1800);
  };

  timer = setTimeout(advanceRequest, 1200);
  return () => { if (timer) clearTimeout(timer); };
}


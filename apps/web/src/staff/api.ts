/**
 * Every API call of the staff, manager and admin screens, one function per
 * route (components.md section 2). The screens call only `api` from this file.
 *
 * VITE_USE_MOCKS=true sends the same requests to the in-browser mock
 * (mock/server.ts) instead of VITE_API_URL. The mock answers like the API:
 * the same JSON shapes (components.md section 4, tests US-LC-*, US-DASH-*,
 * US-ADMIN-*, US-AUTH-*) and the same status codes, so the code below (the
 * token, the refresh on 401, the error codes, the normalize* functions) runs
 * unchanged with either. The mock is loaded only when the switch is on; it is
 * not part of a production build.
 *
 * Every protected call carries `Authorization: Bearer <accessToken>`. On a 401
 * the access token is renewed once with POST /auth/refresh and the call is
 * sent again (log-in-and-out.puml); when that fails, the session ends.
 */
import type { RequestPriority, RequestStatus, UserRole } from '@qrest/shared';
import { NO_DATA } from '@qrest/shared';
import { API_URL } from './config';
import { ApiError, NetworkError } from './errors';
import { session, toRole } from './session';
import type {
  Category,
  DashboardFilter,
  DashboardMetrics,
  Department,
  NewCategory,
  NewStaffAccount,
  QrLink,
  Room,
  StaffAccount,
  StaffPerformanceRow,
  StaffRequest,
  TokenPair,
} from './types';

type Json = Record<string, unknown>;

// ---------------------------------------------------------------- transport

const send: (url: string, init: RequestInit) => Promise<Response> =
  import.meta.env.VITE_USE_MOCKS === 'true'
    ? (url, init) => import('./mock/server').then((mock) => mock.handle(url, init))
    : (url, init) => fetch(url, init);

interface CallOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Login, refresh and GET /categories: no token, no refresh on 401. */
  isPublic?: boolean;
  as?: 'json' | 'blob' | 'none';
}

let refreshing: Promise<boolean> | null = null;

/** POST /auth/refresh, one at a time for every call that got a 401. Also used by the socket. */
export function refreshAccessToken(): Promise<boolean> {
  const token = session.getRefreshToken();
  if (!token) return Promise.resolve(false);
  refreshing ??= api
    .refresh(token)
    .then((answer) => {
      session.renew(answer.accessToken);
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function call<T>(path: string, options: CallOptions = {}, retried = false): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const token = session.getAccessToken();
  if (!options.isPublic && token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await send(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new NetworkError();
  }

  if (response.status === 401 && !options.isPublic && !retried) {
    if (await refreshAccessToken()) return call<T>(path, options, true);
    session.clear();
  }

  if (!response.ok) {
    const body = await response.json().catch(() => undefined);
    const code = body && typeof body === 'object' ? (body as Json).code : undefined;
    throw new ApiError(response.status, typeof code === 'string' ? code : undefined, body);
  }

  if (options.as === 'blob') return (await response.blob()) as T;
  if (options.as === 'none' || response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

// ---------------------------------------------------------------- answers -> types

const str = (value: unknown): string | null =>
  value === null || value === undefined || value === '' ? null : String(value);

const num = (value: unknown): number | null => (typeof value === 'number' ? value : null);

/** A list answer may be a bare array or wrapped, e.g. { requests: [...] } as the tests read it. */
function list(answer: unknown, key: string): Json[] {
  if (Array.isArray(answer)) return answer as Json[];
  const inner = answer && typeof answer === 'object' ? (answer as Json)[key] : undefined;
  return Array.isArray(inner) ? (inner as Json[]) : [];
}

/**
 * A request. components.md names `assignedStaffId` and `categoryId`; the tests
 * read `assignee` (username) and `category` (short name). Both are kept.
 */
function normalizeRequest(raw: Json): StaffRequest {
  const room = raw.room as Json | undefined;
  const category = raw.category as Json | string | undefined;
  const suggestion = (raw.suggestion ?? null) as Json | null;
  const metrics = (raw.metrics ?? null) as Json | null;
  const categoryKey = typeof category === 'string' ? category : str(category?.key);
  const suggestedKey = str(suggestion?.category);
  return {
    id: String(raw.id),
    roomNumber: String(raw.roomNumber ?? room?.roomNumber ?? room?.number ?? ''),
    description: String(raw.description ?? ''),
    status: raw.status as RequestStatus,
    priority: raw.priority as RequestPriority,
    categoryId: String(raw.categoryId ?? (typeof category === 'object' ? category?.id : '') ?? ''),
    categoryKey,
    departmentId: String(raw.departmentId ?? (typeof category === 'object' ? category?.departmentId : '') ?? ''),
    assignee: str(raw.assignee ?? (raw.assignedStaff as Json | undefined)?.username),
    assignedStaffId: str(raw.assignedStaffId),
    targetMinutes: Number(raw.targetMinutes ?? raw.slaTargetMinutes ?? 0),
    createdAt: String(raw.createdAt),
    firstAssignedAt: str(raw.firstAssignedAt),
    startedAt: str(raw.startedAt),
    completedAt: str(raw.completedAt),
    slaBreached: raw.slaBreached === true,
    hasPhoto: Boolean(raw.photoUrl ?? raw.hasPhoto ?? raw.imageObjectKey),
    suggestion: suggestion
      ? {
          categoryId: str(suggestion.categoryId),
          categoryKey: suggestedKey,
          priority: (suggestion.priority ?? null) as RequestPriority | null,
          assignee: str(suggestion.assignee),
        }
      : null,
    suggestedCategoryDiffers: raw.suggestedCategoryDiffers === true,
    metrics: metrics ? { firstResponseMs: num(metrics.firstResponseMs), resolutionMs: num(metrics.resolutionMs) } : null,
  };
}

/** A category: `name` in the asked language (GET /categories?lang=), or both names (admin list). */
function normalizeCategory(raw: Json): Category {
  const name = str(raw.name);
  return {
    id: String(raw.id),
    key: str(raw.key) ?? undefined,
    nameTr: String(raw.nameTr ?? raw.nameTR ?? name ?? ''),
    nameEn: String(raw.nameEn ?? raw.nameEN ?? name ?? ''),
    departmentId: String(raw.departmentId ?? raw.department ?? ''),
    targetMinutes: Number(raw.targetMinutes ?? raw.slaTargetMinutes ?? 0),
    isActive: raw.isActive !== false,
    requestCount: raw.requestCount === undefined ? undefined : Number(raw.requestCount),
  };
}

function normalizeAccount(raw: Json): StaffAccount {
  return {
    id: str(raw.id) ?? undefined,
    username: String(raw.username),
    role: (toRole(raw.role) ?? 'STAFF') as UserRole,
    departmentId: str(raw.departmentId ?? raw.department),
    isActive: raw.isActive !== false,
    openRequests: raw.openRequests === undefined ? undefined : Number(raw.openRequests),
    deactivatedAt: str(raw.deactivatedAt),
  };
}

function normalizeRoom(raw: Json): Room {
  return {
    number: String(raw.number ?? raw.roomNumber),
    isActive: raw.isActive !== false,
    requestCount: raw.requestCount === undefined ? undefined : Number(raw.requestCount),
    deactivatedAt: str(raw.deactivatedAt),
  };
}

/** A dashboard average: a number, or "no data" (D-DASH-2). */
const average = (value: unknown) => (typeof value === 'number' ? value : NO_DATA);

function normalizeStaffRow(raw: Json): StaffPerformanceRow {
  return {
    id: str(raw.id) ?? undefined,
    username: String(raw.username ?? raw.staff ?? ''),
    departmentId: str(raw.departmentId ?? raw.department),
    completed: Number(raw.completed ?? 0),
    avgClaimToDoneMinutes: average(raw.avgClaimToDoneMinutes),
    avgRating: average(raw.avgRating),
    ratingCount: raw.ratingCount === undefined ? undefined : Number(raw.ratingCount),
    openNow: raw.openNow === undefined ? undefined : Number(raw.openNow),
    isActive: raw.isActive === undefined ? undefined : raw.isActive !== false,
  };
}

function normalizeMetrics(raw: Json): DashboardMetrics {
  const satisfaction = (raw.satisfaction ?? {}) as Json;
  const sla = (raw.sla ?? {}) as Json;
  return {
    totalRequests: Number(raw.totalRequests ?? 0),
    firstResponseMinutes: average(raw.firstResponseMinutes),
    firstResponseCount: num(raw.firstResponseCount) ?? undefined,
    resolutionMinutes: average(raw.resolutionMinutes),
    resolutionCount: num(raw.resolutionCount) ?? undefined,
    categoryDistribution: (raw.categoryDistribution ?? {}) as Record<string, number>,
    peakHours: (raw.peakHours ?? {}) as Record<string, number>,
    satisfaction: { average: average(satisfaction.average), count: Number(satisfaction.count ?? 0) },
    sla: {
      breachRatePercent: average(sla.breachRatePercent),
      breached: Number(sla.breached ?? 0),
      total: Number(sla.total ?? 0),
    },
    appliedFilters: (raw.appliedFilters ?? { category: 'all', staff: 'all' }) as DashboardMetrics['appliedFilters'],
  };
}

function query(filter: DashboardFilter): string {
  const params = new URLSearchParams();
  for (const key of ['from', 'to', 'category', 'staff'] as const) {
    const value = filter[key];
    if (value) params.set(key, value);
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

const id = encodeURIComponent;

/** Room numbers are sent as numbers when they are numeric, as the tests send them. */
const roomValue = (number: string) => (/^\d+$/.test(number) ? Number(number) : number);

const request = async (path: string, options?: CallOptions) => normalizeRequest(await call<Json>(path, options));

// ---------------------------------------------------------------- the routes

export const api = {
  // AuthModule

  /** POST /auth/login */
  login: (username: string, password: string) =>
    call<TokenPair>('/auth/login', { method: 'POST', body: { username, password }, isPublic: true }),
  /** POST /auth/refresh: a new access token; the refresh token is not rotated (components.md 5.3). */
  refresh: (refreshToken: string) =>
    call<{ accessToken: string }>('/auth/refresh', { method: 'POST', body: { refreshToken }, isPublic: true }),
  /** POST /auth/logout */
  logout: (refreshToken: string) => call<void>('/auth/logout', { method: 'POST', body: { refreshToken }, as: 'none' }),

  // RequestsModule (staff routes)

  /** GET /staff/requests: open requests, HIGH first, then oldest; own department for STAFF. */
  listQueue: async (): Promise<StaffRequest[]> => list(await call('/staff/requests'), 'requests').map(normalizeRequest),
  /** GET /requests/:id, with the SLA breach flag (US-LC-11). */
  getRequest: (requestId: string) => request(`/requests/${id(requestId)}`),
  /** GET /requests/:id/photo: the photo bytes, only through the API (D-FORM-2). */
  getRequestPhoto: (requestId: string) => call<Blob>(`/requests/${id(requestId)}/photo`, { as: 'blob' }),
  /** POST /requests/:id/claim */
  claim: (requestId: string) => request(`/requests/${id(requestId)}/claim`, { method: 'POST' }),
  /** POST /requests/:id/release */
  release: (requestId: string) => request(`/requests/${id(requestId)}/release`, { method: 'POST' }),
  /** POST /requests/:id/start */
  start: (requestId: string) => request(`/requests/${id(requestId)}/start`, { method: 'POST' }),
  /** POST /requests/:id/complete */
  complete: (requestId: string) => request(`/requests/${id(requestId)}/complete`, { method: 'POST' }),
  /** PATCH /requests/:id/priority { priority } (US-AI-02 2.4) */
  changePriority: (requestId: string, priority: RequestPriority) =>
    request(`/requests/${id(requestId)}/priority`, { method: 'PATCH', body: { priority } }),
  /** PATCH /requests/:id/category { category } (US-AI-02 2.3; only while CREATED, D-AI-5) */
  changeCategory: (requestId: string, category: Category) =>
    request(`/requests/${id(requestId)}/category`, { method: 'PATCH', body: { category: category.key ?? category.id } }),
  /** POST /requests/:id/reassign { staffId } */
  reassign: (requestId: string, staffId: string) =>
    request(`/requests/${id(requestId)}/reassign`, { method: 'POST', body: { staffId } }),
  /** POST /requests/:id/cancel */
  cancel: (requestId: string) => request(`/requests/${id(requestId)}/cancel`, { method: 'POST' }),

  // DashboardModule

  /** GET /dashboard/metrics?from&to&category&staff */
  getMetrics: async (filter: DashboardFilter) => normalizeMetrics(await call<Json>(`/dashboard/metrics${query(filter)}`)),
  /** GET /dashboard/staff?from&to&category&staff */
  getStaffPerformance: async (filter: DashboardFilter): Promise<StaffPerformanceRow[]> =>
    list(await call(`/dashboard/staff${query(filter)}`), 'staff').map(normalizeStaffRow),

  // AdminModule

  /** GET /categories?lang=: the active categories with their name in that language (public, US-FORM-01). */
  listActiveCategories: async (lang: 'tr' | 'en'): Promise<Category[]> =>
    list(await call(`/categories?lang=${lang}`, { isPublic: true }), 'categories').map(normalizeCategory),
  /** POST /admin/categories { nameTr, nameEn, department, targetMinutes } */
  createCategory: async (category: NewCategory) =>
    normalizeCategory(
      await call<Json>('/admin/categories', {
        method: 'POST',
        body: {
          nameTr: category.nameTr,
          nameEn: category.nameEn,
          department: category.departmentId,
          targetMinutes: category.targetMinutes,
        },
      }),
    ),
  /** PATCH /admin/categories/:id (D-ADMIN-3: existing requests keep their target) */
  updateCategory: async (categoryId: string, change: Partial<NewCategory>) =>
    normalizeCategory(
      await call<Json>(`/admin/categories/${id(categoryId)}`, {
        method: 'PATCH',
        body: {
          nameTr: change.nameTr,
          nameEn: change.nameEn,
          department: change.departmentId,
          targetMinutes: change.targetMinutes,
        },
      }),
    ),
  /** DELETE /admin/categories/:id: deactivates (D-ADMIN-1) */
  deactivateCategory: (categoryId: string) => call<void>(`/admin/categories/${id(categoryId)}`, { method: 'DELETE', as: 'none' }),
  /** POST /admin/rooms { number } */
  createRoom: async (number: string) =>
    normalizeRoom((await call<Json | undefined>('/admin/rooms', { method: 'POST', body: { number: roomValue(number) } })) ?? { number }),
  /** DELETE /admin/rooms/:number: deactivates (D-ADMIN-1) */
  deactivateRoom: (number: string) => call<void>(`/admin/rooms/${id(number)}`, { method: 'DELETE', as: 'none' }),
  /** POST /admin/staff { username, role, department, password } */
  createStaffAccount: async (account: NewStaffAccount) =>
    normalizeAccount(
      (await call<Json | undefined>('/admin/staff', {
        method: 'POST',
        body: {
          username: account.username,
          role: account.role,
          department: account.departmentId ?? undefined,
          password: account.password,
        },
      })) ?? { ...account },
    ),
  /** PATCH /admin/staff/:username { role, department } */
  updateStaffAccount: async (username: string, change: { role: UserRole; departmentId: string | null }) =>
    normalizeAccount(
      (await call<Json | undefined>(`/admin/staff/${id(username)}`, {
        method: 'PATCH',
        body: { role: change.role, department: change.departmentId },
      })) ?? { username, ...change },
    ),
  /** POST /admin/staff/:username/deactivate (409 with openRequests, D-ADMIN-2) */
  deactivateStaffAccount: (username: string) =>
    call<void>(`/admin/staff/${id(username)}/deactivate`, { method: 'POST', as: 'none' }),
  /** POST /admin/staff/:username/password { password } */
  setStaffPassword: (username: string, password: string) =>
    call<void>(`/admin/staff/${id(username)}/password`, { method: 'POST', body: { password }, as: 'none' }),
  /** POST /admin/rooms/:number/qr: the token and the guest link of a room (D-ADMIN-4). */
  createQrLink: (number: string) => call<QrLink>(`/admin/rooms/${id(number)}/qr`, { method: 'POST' }),
  /** GET /admin/rooms/:number/qr.png: one PNG per room. */
  getQrPng: (number: string) => call<Blob>(`/admin/rooms/${id(number)}/qr.png`, { as: 'blob' }),
  /** POST /admin/rooms/qr.pdf { rooms }: one PDF, a page per room. */
  getQrPdf: (numbers: string[]) =>
    call<Blob>('/admin/rooms/qr.pdf', { method: 'POST', body: { rooms: numbers.map(roomValue) }, as: 'blob' }),

  // Not in components.md: the admin screens need these lists. Proposed to the
  // backend; until it decides, the paths below are a proposal.

  /** PROPOSED GET /admin/rooms: every room, active and inactive. */
  listRooms: async (): Promise<Room[]> => list(await call('/admin/rooms'), 'rooms').map(normalizeRoom),
  /** PROPOSED GET /admin/staff: every account, active and inactive. */
  listStaffAccounts: async (): Promise<StaffAccount[]> => list(await call('/admin/staff'), 'staff').map(normalizeAccount),
  /** PROPOSED GET /admin/categories: every category with both names, active and inactive. */
  listAllCategories: async (): Promise<Category[]> =>
    list(await call('/admin/categories'), 'categories').map(normalizeCategory),
  /** PROPOSED GET /departments: id and name of each department. */
  listDepartments: async (): Promise<Department[]> =>
    list(await call('/departments'), 'departments').map((raw) => ({
      id: String(raw.id ?? raw.name),
      name: String(raw.name ?? raw.id),
    })),
};

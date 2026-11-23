/**
 * The in-browser mock of the API (VITE_USE_MOCKS=true). api.ts sends every
 * request here instead of to VITE_API_URL, and this file answers like the
 * API: one handler per route, the JSON shapes of components.md section 4 and
 * of apps/api (request-json.ts, admin-json.ts), the error codes of ApiErrorCode
 * and FieldErrorCode, the roles of components.md 2.2 (401, 403), the transition
 * table (409), the "no data" averages (D-DASH-2) and the admin safeguards
 * (409, D-ADMIN-2, 2.7).
 *
 * It also publishes the real-time events through the fake emitter, and while a
 * screen is connected it plays a little hotel life: new guest requests and SLA
 * breaches. In the browser console, `qrestMock` sends them by hand.
 *
 * Loaded only by api.ts when VITE_USE_MOCKS=true; never part of a production build.
 */
import { ApiErrorCode, FieldErrorCode, NO_DATA, RealtimeEvent, RequestPriority, RequestStatus, UserRole } from '@qrest/shared';
import { realtime, type FakeRealtime } from '../realtime';
import { decodeClaims } from '../session';
import {
  HOTEL_OFFSET_MS,
  departments,
  incomingRequests,
  initialAccounts,
  initialCategories,
  initialOpenRequests,
  initialRooms,
  pastRequests,
  type MockAccount,
  type MockRequest,
  type PastRequest,
} from './data';
import { mockPdf, mockPng } from './files';

type Json = Record<string, unknown>;

const state = {
  categories: initialCategories(),
  accounts: initialAccounts(),
  rooms: initialRooms(),
  open: initialOpenRequests(),
  closed: [] as MockRequest[],
  past: [] as PastRequest[],
  /** Logged-out refresh tokens. Any other mock refresh token stays valid, so a page reload (which resets this mock) keeps the session. */
  revokedTokens: new Set<string>(),
};
state.past = pastRequests(state.categories, state.accounts);

/** api.ts and realtime.ts select the mocks together, so the live connection here is the fake emitter. */
const fakeRealtime = realtime as FakeRealtime;

const OPEN: RequestStatus[] = [RequestStatus.CREATED, RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS];
const ACCESS_SECONDS = 15 * 60; // D-AUTH-1
const DAY = 86_400_000;
const now = () => new Date().toISOString();

// ---------------------------------------------------------------- answers

class Answer {
  constructor(
    readonly status: number,
    readonly body?: unknown,
  ) {}
}

/** Stop a handler with an error answer `{ code, message }` (components.md section 3). */
function fail(status: number, code: ApiErrorCode, extra: Json = {}): never {
  throw new Answer(status, { code, message: code, ...extra });
}

/** 400 VALIDATION_FAILED with the reason of each field, as FieldErrors.throwIfAny in the API. */
function invalid(errors: Record<string, FieldErrorCode>, extra: Json = {}): never {
  fail(400, ApiErrorCode.VALIDATION_FAILED, { errors, ...extra });
}

function toResponse(answer: Answer): Response {
  if (answer.body instanceof Blob) {
    return new Response(answer.body, { status: answer.status, headers: { 'Content-Type': answer.body.type } });
  }
  return new Response(answer.body === undefined ? null : JSON.stringify(answer.body), {
    status: answer.status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// ---------------------------------------------------------------- auth

function base64url(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Claims of components.md section 4 (sub, role, departmentId), unsigned: the mock does not need a signature. */
function accessTokenFor(account: MockAccount): string {
  const claims = {
    sub: account.id,
    typ: 'access',
    role: account.role,
    departmentId: account.departmentId,
    exp: Math.floor(Date.now() / 1000) + ACCESS_SECONDS,
  };
  const header = base64url({ alg: 'none', typ: 'JWT' });
  return [header, base64url(claims), 'mock'].join('.');
}

/** JwtAuthGuard and RolesGuard: 401 without a valid access token, 403 for another role. */
function caller(headers: Headers, ...roles: UserRole[]): MockAccount {
  const token = headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  const claims = token ? decodeClaims(token) : {};
  const account = state.accounts.find((a) => a.id === claims.sub && a.isActive);
  if (!account || (claims.exp ?? 0) < Date.now() / 1000) fail(401, ApiErrorCode.UNAUTHENTICATED);
  if (roles.length && !roles.includes(account.role)) fail(403, ApiErrorCode.FORBIDDEN_ROLE);
  return account;
}

// ---------------------------------------------------------------- requests

const categoryById = (id: string) => state.categories.find((c) => c.id === id);

function breached(request: MockRequest, at = Date.now()): boolean {
  if (request.status === RequestStatus.CANCELLED) return false;
  const end = request.completedAt ? Date.parse(request.completedAt) : at;
  return (end - Date.parse(request.createdAt)) / 60_000 > request.targetMinutes;
}

const msBetween = (from: string, to: string | null) => (to ? Date.parse(to) - Date.parse(from) : null);

/** The request as the API sends it (staffRequestJson in apps/api/src/requests/request-json.ts). */
function toApi(request: MockRequest, withMetrics = false): Json {
  const suggested = categoryById(request.suggestion.categoryId);
  return {
    id: request.id,
    room: request.roomNumber,
    description: request.description,
    status: request.status,
    priority: request.priority,
    // The id and a readable key side by side (Güney, PR #11).
    categoryId: request.categoryId,
    category: categoryById(request.categoryId)?.nameEn ?? null,
    departmentId: request.departmentId,
    assignee: request.assignee,
    assignedStaffId: request.assignedStaffId,
    assignedAt: request.assignedAt,
    slaTargetMinutes: request.targetMinutes,
    targetMinutes: request.targetMinutes,
    createdAt: request.createdAt,
    firstAssignedAt: request.firstAssignedAt,
    startedAt: request.startedAt,
    completedAt: request.completedAt,
    slaBreached: breached(request),
    photoUrl: request.hasPhoto ? `/requests/${request.id}/photo` : null,
    suggestedCategoryId: request.suggestion.categoryId,
    suggestion: {
      category: suggested?.nameEn ?? null,
      priority: request.suggestion.priority,
      staff: request.suggestion.assignee,
    },
    suggestedCategoryDiffers: request.suggestion.categoryId !== request.categoryId,
    ...(withMetrics
      ? {
          metrics: {
            firstResponseMs: msBetween(request.createdAt, request.firstAssignedAt),
            resolutionMs: msBetween(request.createdAt, request.completedAt),
          },
        }
      : {}),
  };
}

const priorityRank: Record<RequestPriority, number> = { HIGH: 0, NORMAL: 1, LOW: 2 };

/** RequestsService.read: STAFF only for the own department. */
function find(id: string, account: MockAccount): MockRequest {
  const request = [...state.open, ...state.closed].find((r) => r.id === id) ?? fail(404, ApiErrorCode.NOT_FOUND);
  if (account.role === UserRole.STAFF && request.departmentId !== account.departmentId) fail(403, ApiErrorCode.OTHER_DEPARTMENT);
  return request;
}

function publishUpdated(request: MockRequest): void {
  fakeRealtime.emit(RealtimeEvent.REQUEST_UPDATED, {
    id: request.id,
    status: request.status,
    assignedStaffId: request.assignedStaffId,
  });
}

/** RequestLifecycleService: the transition table (409), then the owner rule (403). */
function change(
  id: string,
  account: MockAccount,
  from: RequestStatus[],
  apply: (request: MockRequest) => void,
  ownerOnly: boolean,
): Answer {
  const request = find(id, account);
  if (!from.includes(request.status)) fail(409, ApiErrorCode.INVALID_TRANSITION);
  if (ownerOnly && request.assignedStaffId !== account.id) fail(403, ApiErrorCode.NOT_REQUEST_OWNER);
  apply(request);
  if (!OPEN.includes(request.status)) {
    state.open = state.open.filter((r) => r.id !== request.id);
    state.closed.push(request);
  }
  publishUpdated(request);
  return new Answer(200, toApi(request));
}

// ---------------------------------------------------------------- dashboard

const dayStart = (date: string) => Date.parse(`${date}T00:00:00Z`) - HOTEL_OFFSET_MS;
const hotelDate = (time: number) => new Date(time + HOTEL_OFFSET_MS).toISOString().slice(0, 10);

interface Row {
  createdAt: number;
  categoryId: string;
  status: RequestStatus;
  targetMinutes: number;
  firstResponse: number | null;
  resolution: number | null;
  claimToDone: number | null;
  owner: string | null;
  rating: number | null;
}

function rows(): Row[] {
  const minutes = (from: string, to: string | null) => (to ? Math.round((Date.parse(to) - Date.parse(from)) / 600) / 100 : null);
  const live: Row[] = [...state.open, ...state.closed].map((r) => ({
    createdAt: Date.parse(r.createdAt),
    categoryId: r.categoryId,
    status: r.status,
    targetMinutes: r.targetMinutes,
    firstResponse: minutes(r.createdAt, r.firstAssignedAt),
    resolution: minutes(r.createdAt, r.completedAt),
    claimToDone: r.completedAt && r.firstAssignedAt ? minutes(r.firstAssignedAt, r.completedAt) : null,
    owner: r.assignee,
    rating: null,
  }));
  return [...state.past.map((p) => ({ ...p, owner: p.completedBy })), ...live];
}

/** from, to (YYYY-MM-DD, both included, hotel time), categoryId, staffId (ids), as parseDashboardFilter. */
function applyFilter(query: URLSearchParams) {
  const fromParam = query.get('from') ?? '';
  const toParam = query.get('to') ?? '';
  const categoryId = query.get('categoryId') ?? '';
  const staffId = query.get('staffId') ?? '';
  const valid = (text: string) => !text || /^\d{4}-\d{2}-\d{2}$/.test(text);
  const errors: Record<string, FieldErrorCode> = {};
  if (!valid(fromParam)) errors.from = FieldErrorCode.INVALID;
  if (!valid(toParam)) errors.to = FieldErrorCode.INVALID;
  if (categoryId && !categoryById(categoryId)) errors.categoryId = FieldErrorCode.UNKNOWN_CATEGORY;
  const staffAccount = staffId ? state.accounts.find((a) => a.id === staffId && a.role === UserRole.STAFF) : undefined;
  if (staffId && !staffAccount) errors.staffId = FieldErrorCode.UNKNOWN_STAFF;
  if (!errors.from && !errors.to && fromParam && toParam && toParam < fromParam) errors.to = FieldErrorCode.BEFORE_FROM;
  if (Object.keys(errors).length) invalid(errors);
  const to = toParam || hotelDate(Date.now());
  const from = fromParam || hotelDate(dayStart(to) - 6 * DAY);
  const start = dayStart(from);
  const end = dayStart(to) + DAY;
  const staff = staffAccount?.username ?? '';
  const matching = rows().filter(
    (r) =>
      r.createdAt >= start &&
      r.createdAt < end &&
      (!categoryId || r.categoryId === categoryId) &&
      (!staff || r.owner === staff),
  );
  return {
    matching,
    applied: {
      from,
      to,
      rangeDays: Math.round((dayStart(to) - dayStart(from)) / DAY) + 1,
      timeZone: 'Europe/Istanbul',
      categoryId: categoryId || null,
      category: categoryById(categoryId)?.nameEn ?? 'all',
      staffId: staffId || null,
      staff: staff || 'all',
    },
  };
}

function mean(values: number[]): number | typeof NO_DATA {
  if (!values.length) return NO_DATA;
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
}

function metrics(query: URLSearchParams): Json {
  const { matching, applied } = applyFilter(query);
  const notCancelled = matching.filter((r) => r.status !== RequestStatus.CANCELLED);
  const firstResponses = notCancelled.flatMap((r) => (r.firstResponse === null ? [] : [r.firstResponse]));
  const resolutions = notCancelled.flatMap((r) => (r.resolution === null ? [] : [r.resolution]));
  const ratings = matching.flatMap((r) => (r.rating === null ? [] : [r.rating]));
  const breachedCount = notCancelled.filter((r) => (r.resolution ?? (Date.now() - r.createdAt) / 60_000) > r.targetMinutes).length;
  const categoryDistribution: Record<string, number> = {};
  const peakHours: Record<string, number> = {};
  for (let hour = 0; hour < 24; hour++) peakHours[String(hour)] = 0;
  for (const row of matching) {
    // Keyed by the category's name, so an inactive category keeps its name on the dashboard.
    const key = categoryById(row.categoryId)?.nameEn ?? row.categoryId;
    categoryDistribution[key] = (categoryDistribution[key] ?? 0) + 1;
    peakHours[String(new Date(row.createdAt + HOTEL_OFFSET_MS).getUTCHours())] += 1;
  }
  return {
    totalRequests: matching.length,
    firstResponseMinutes: mean(firstResponses),
    firstResponseCount: firstResponses.length,
    resolutionMinutes: mean(resolutions),
    resolutionCount: resolutions.length,
    categoryDistribution,
    peakHours,
    satisfaction: { average: mean(ratings), count: ratings.length },
    sla: {
      breachRatePercent: notCancelled.length ? Math.round((breachedCount / notCancelled.length) * 100) : NO_DATA,
      breached: breachedCount,
      total: notCancelled.length,
    },
    appliedFilters: applied,
  };
}

function staffPerformance(query: URLSearchParams): Json {
  const { matching } = applyFilter(query);
  const staffId = query.get('staffId');
  return {
    staff: state.accounts
      .filter((a) => a.role === UserRole.STAFF && (!staffId || a.id === staffId))
      .map((account) => {
        const done = matching.filter(
          (r) => r.owner === account.username && (r.status === RequestStatus.DONE || r.status === RequestStatus.RATED),
        );
        const ratings = done.flatMap((r) => (r.rating === null ? [] : [r.rating]));
        return {
          id: account.id,
          username: account.username,
          departmentId: account.departmentId,
          isActive: account.isActive,
          completed: done.length,
          avgClaimToDoneMinutes: mean(done.flatMap((r) => (r.claimToDone === null ? [] : [r.claimToDone]))),
          avgRating: mean(ratings),
          ratingCount: ratings.length,
          openNow: state.open.filter((r) => r.assignedStaffId === account.id && r.status !== RequestStatus.CREATED).length,
        };
      }),
  };
}

// ---------------------------------------------------------------- admin

function publicAccount(account: MockAccount): Json {
  // US-AUTH-05 5.2: never a password or a hash in an answer.
  const { password: _password, ...rest } = account;
  return {
    ...rest,
    openRequests: state.open.filter((r) => r.assignedStaffId === account.id && r.status !== RequestStatus.CREATED).length,
  };
}

/** A category as the API sends it: schema field names (nameTR, nameEN, departmentId, slaTargetMinutes). */
function categoryToApi(category: (typeof state.categories)[number]): Json {
  return {
    id: category.id,
    nameTR: category.nameTr,
    nameEN: category.nameEn,
    departmentId: category.departmentId,
    slaTargetMinutes: category.targetMinutes,
    isActive: category.isActive,
  };
}

/** A room as the API sends it (roomJson): roomNumber, a string. */
function roomToApi(room: (typeof state.rooms)[number]): Json {
  return {
    id: `room-${room.number}`,
    roomNumber: room.number,
    isActive: room.isActive,
    requestCount: room.requestCount,
    deactivatedAt: room.deactivatedAt,
  };
}

/** Roles are the uppercase UserRole values only (Güney, PR #11). */
const exactRole = (value: unknown): UserRole | null =>
  (Object.values(UserRole) as unknown[]).includes(value) ? (value as UserRole) : null;

const validTarget = (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value > 0;
const activeAdmins = () => state.accounts.filter((a) => a.role === UserRole.ADMIN && a.isActive);
const departmentExists = (value: unknown) => departments.some((d) => d.id === value);

// ---------------------------------------------------------------- routes

interface Context {
  params: string[];
  query: URLSearchParams;
  body: Json;
  headers: Headers;
}

type Handler = (ctx: Context) => Answer | Promise<Answer>;

const ok = (body?: unknown) => new Answer(200, body ?? {});
const created = (body: unknown) => new Answer(201, body);

const routes: Array<[string, RegExp, Handler]> = [
  // AuthModule
  ['POST', /^\/auth\/login$/, ({ body }) => {
    const account = state.accounts.find((a) => a.username === body.username);
    // US-AUTH-01 1.2: one answer for a wrong password and an unknown username.
    if (!account || !account.isActive || account.password !== body.password) fail(401, ApiErrorCode.INVALID_CREDENTIALS);
    // AuthService.login answers with the two tokens only.
    return ok({
      accessToken: accessTokenFor(account),
      // crypto.randomUUID, not Math.random: a token is never made from a guessable number (SonarQube, #15 D5).
      refreshToken: `mock-refresh-${account.username}-${crypto.randomUUID()}`,
    });
  }],
  ['POST', /^\/auth\/refresh$/, ({ body }) => {
    const token = String(body.refreshToken ?? '');
    const account = state.accounts.find((a) => a.username === token.split('-')[2] && a.isActive);
    if (!token.startsWith('mock-refresh-') || state.revokedTokens.has(token) || !account) fail(401, ApiErrorCode.REFRESH_TOKEN_INVALID);
    return ok({ accessToken: accessTokenFor(account) });
  }],
  ['POST', /^\/auth\/logout$/, ({ headers, body }) => {
    caller(headers);
    state.revokedTokens.add(String(body.refreshToken ?? ''));
    return ok();
  }],

  // RequestsModule
  ['GET', /^\/staff\/requests$/, ({ headers }) => {
    const account = caller(headers);
    const requests = state.open
      .filter((r) => account.role !== UserRole.STAFF || r.departmentId === account.departmentId)
      .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority] || a.createdAt.localeCompare(b.createdAt))
      .map((r) => toApi(r));
    return ok({ requests });
  }],
  ['GET', /^\/requests\/([^/]+)$/, ({ headers, params }) => ok(toApi(find(params[0], caller(headers)), true))],
  ['GET', /^\/requests\/([^/]+)\/photo$/, async ({ headers, params }) => {
    const request = find(params[0], caller(headers));
    if (!request.hasPhoto) fail(404, ApiErrorCode.NOT_FOUND);
    return ok(await mockPng(`Photo · Room ${request.roomNumber}`, 'photo'));
  }],
  ['POST', /^\/requests\/([^/]+)\/claim$/, ({ headers, params }) => {
    const account = caller(headers, UserRole.STAFF);
    return change(params[0], account, [RequestStatus.CREATED], (r) => {
      r.status = RequestStatus.ASSIGNED;
      r.assignee = account.username;
      r.assignedStaffId = account.id;
      r.assignedAt = now();
      r.firstAssignedAt ??= r.assignedAt;
    }, false);
  }],
  ['POST', /^\/requests\/([^/]+)\/release$/, ({ headers, params }) =>
    change(params[0], caller(headers, UserRole.STAFF), [RequestStatus.ASSIGNED], (r) => {
      r.status = RequestStatus.CREATED;
      r.assignee = null;
      r.assignedStaffId = null;
      r.assignedAt = null;
    }, true)],
  ['POST', /^\/requests\/([^/]+)\/start$/, ({ headers, params }) =>
    change(params[0], caller(headers, UserRole.STAFF), [RequestStatus.ASSIGNED], (r) => {
      r.status = RequestStatus.IN_PROGRESS;
      r.startedAt = now();
    }, true)],
  ['POST', /^\/requests\/([^/]+)\/complete$/, ({ headers, params }) =>
    change(params[0], caller(headers, UserRole.STAFF), [RequestStatus.IN_PROGRESS], (r) => {
      r.status = RequestStatus.DONE;
      r.completedAt = now();
    }, true)],
  ['PATCH', /^\/requests\/([^/]+)\/priority$/, ({ headers, params, body }) => {
    const priority = body.priority as RequestPriority;
    if (!Object.values(RequestPriority).includes(priority)) invalid({ priority: FieldErrorCode.INVALID });
    return change(params[0], caller(headers), OPEN, (r) => {
      r.priority = priority;
    }, false);
  }],
  ['PATCH', /^\/requests\/([^/]+)\/category$/, ({ headers, params, body }) => {
    const account = caller(headers, UserRole.MANAGER, UserRole.ADMIN);
    const category = state.categories.find((c) => c.id === body.categoryId);
    if (!category || !category.isActive) invalid({ categoryId: FieldErrorCode.UNKNOWN_CATEGORY });
    // D-AI-5: only while CREATED.
    return change(params[0], account, [RequestStatus.CREATED], (r) => {
      r.categoryId = category.id;
      r.departmentId = category.departmentId;
    }, false);
  }],
  ['POST', /^\/requests\/([^/]+)\/reassign$/, ({ headers, params, body }) => {
    const account = caller(headers, UserRole.MANAGER, UserRole.ADMIN);
    const request = find(params[0], account);
    if (!OPEN.slice(0, 2).includes(request.status)) fail(409, ApiErrorCode.INVALID_TRANSITION);
    const target = state.accounts.find((a) => a.id === body.staffId && a.isActive && a.role === UserRole.STAFF);
    if (!target) invalid({ staffId: FieldErrorCode.UNKNOWN_STAFF });
    if (target.departmentId !== request.departmentId) fail(403, ApiErrorCode.OTHER_DEPARTMENT);
    return change(params[0], account, [RequestStatus.CREATED, RequestStatus.ASSIGNED], (r) => {
      r.status = RequestStatus.ASSIGNED;
      r.assignee = target.username;
      r.assignedStaffId = target.id;
      r.assignedAt = now();
      r.firstAssignedAt ??= r.assignedAt;
    }, false);
  }],
  ['POST', /^\/requests\/([^/]+)\/cancel$/, ({ headers, params }) =>
    change(params[0], caller(headers, UserRole.MANAGER, UserRole.ADMIN), OPEN, (r) => {
      r.status = RequestStatus.CANCELLED;
      r.cancelledAt = now();
    }, false)],

  // DashboardModule
  ['GET', /^\/dashboard\/metrics$/, ({ headers, query }) => {
    caller(headers, UserRole.MANAGER, UserRole.ADMIN);
    return ok(metrics(query));
  }],
  ['GET', /^\/dashboard\/staff$/, ({ headers, query }) => {
    caller(headers, UserRole.MANAGER, UserRole.ADMIN);
    return ok(staffPerformance(query));
  }],

  // AdminModule
  ['GET', /^\/categories$/, ({ query }) => {
    const lang = query.get('lang') === 'tr' ? 'tr' : 'en';
    return ok({
      categories: state.categories
        .filter((c) => c.isActive)
        .map((c) => ({ id: c.id, name: lang === 'tr' ? c.nameTr : c.nameEn })),
    });
  }],
  ['GET', /^\/admin\/categories$/, ({ headers }) => {
    caller(headers, UserRole.ADMIN);
    const counts = new Map<string, number>();
    for (const row of rows()) counts.set(row.categoryId, (counts.get(row.categoryId) ?? 0) + 1);
    return ok({ categories: state.categories.map((c) => ({ ...categoryToApi(c), requestCount: counts.get(c.id) ?? 0 })) });
  }],
  ['POST', /^\/admin\/categories$/, ({ headers, body }) => {
    caller(headers, UserRole.ADMIN);
    // Schema field names: nameTR, nameEN, departmentId, slaTargetMinutes.
    const errors: Record<string, FieldErrorCode> = {};
    if (!String(body.nameTR ?? '').trim()) errors.nameTR = FieldErrorCode.REQUIRED;
    if (!String(body.nameEN ?? '').trim()) errors.nameEN = FieldErrorCode.REQUIRED;
    if (!body.departmentId) errors.departmentId = FieldErrorCode.REQUIRED;
    else if (!departmentExists(body.departmentId)) errors.departmentId = FieldErrorCode.UNKNOWN_DEPARTMENT;
    if (!validTarget(body.slaTargetMinutes)) errors.slaTargetMinutes = FieldErrorCode.INVALID;
    if (Object.keys(errors).length) invalid(errors);
    if (state.categories.some((c) => c.nameEn === String(body.nameEN).trim())) fail(409, ApiErrorCode.ALREADY_EXISTS);
    const category = {
      id: `cat-${Date.now()}`,
      nameTr: String(body.nameTR).trim(),
      nameEn: String(body.nameEN).trim(),
      departmentId: String(body.departmentId),
      targetMinutes: body.slaTargetMinutes as number,
      isActive: true,
    };
    state.categories.push(category);
    return created({ ...categoryToApi(category), requestCount: 0 });
  }],
  ['PATCH', /^\/admin\/categories\/([^/]+)$/, ({ headers, params, body }) => {
    caller(headers, UserRole.ADMIN);
    const category = categoryById(params[0]) ?? fail(404, ApiErrorCode.NOT_FOUND);
    if (body.slaTargetMinutes !== undefined && !validTarget(body.slaTargetMinutes)) invalid({ slaTargetMinutes: FieldErrorCode.INVALID });
    if (body.departmentId !== undefined && !departmentExists(body.departmentId)) invalid({ departmentId: FieldErrorCode.UNKNOWN_DEPARTMENT });
    // A new department is refused while staff hold requests of the category (CategoriesService.update).
    if (body.departmentId !== undefined && body.departmentId !== category.departmentId) {
      const held = state.open.filter(
        (r) => r.categoryId === category.id && (r.status === RequestStatus.ASSIGNED || r.status === RequestStatus.IN_PROGRESS),
      );
      if (held.length) {
        fail(409, ApiErrorCode.HAS_OPEN_REQUESTS, { openRequests: held.map((r) => ({ id: r.id, status: r.status, room: r.roomNumber })) });
      }
    }
    // D-ADMIN-3: requests already created keep their own targetMinutes.
    if (body.nameTR !== undefined) category.nameTr = String(body.nameTR).trim();
    if (body.nameEN !== undefined) category.nameEn = String(body.nameEN).trim();
    if (body.departmentId !== undefined) category.departmentId = String(body.departmentId);
    if (body.slaTargetMinutes !== undefined) category.targetMinutes = body.slaTargetMinutes as number;
    return ok(categoryToApi(category));
  }],
  ['DELETE', /^\/admin\/categories\/([^/]+)$/, ({ headers, params }) => {
    caller(headers, UserRole.ADMIN);
    const category = categoryById(params[0]) ?? fail(404, ApiErrorCode.NOT_FOUND);
    category.isActive = false;
    return ok(categoryToApi(category));
  }],
  ['GET', /^\/admin\/rooms$/, ({ headers }) => {
    caller(headers, UserRole.ADMIN);
    return ok({ rooms: state.rooms.map(roomToApi) });
  }],
  ['POST', /^\/admin\/rooms\/qr\.pdf$/, ({ headers, body }) => {
    caller(headers, UserRole.ADMIN);
    // { roomNumbers: ["101", ...] }, strings (US-ADMIN-04 4.2).
    const roomNumbers = Array.isArray(body.roomNumbers) ? body.roomNumbers : [];
    if (!roomNumbers.length || roomNumbers.some((n) => typeof n !== 'string')) invalid({ roomNumbers: FieldErrorCode.REQUIRED });
    const unknownRooms = (roomNumbers as string[]).filter((n) => !state.rooms.some((r) => r.number === n && r.isActive));
    if (unknownRooms.length) invalid({ roomNumbers: FieldErrorCode.UNKNOWN_ROOM }, { unknownRooms });
    return ok(mockPdf(roomNumbers as string[]));
  }],
  ['POST', /^\/admin\/rooms$/, ({ headers, body }) => {
    caller(headers, UserRole.ADMIN);
    // { roomNumber } as a string (schema field name).
    if (typeof body.roomNumber !== 'string' || !body.roomNumber.trim()) {
      invalid({ roomNumber: body.roomNumber === undefined || body.roomNumber === '' ? FieldErrorCode.REQUIRED : FieldErrorCode.INVALID });
    }
    const number = body.roomNumber.trim();
    if (state.rooms.some((r) => r.number === number)) fail(409, ApiErrorCode.ALREADY_EXISTS);
    const room = { number, isActive: true, requestCount: 0, deactivatedAt: null };
    state.rooms.push(room);
    state.rooms.sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
    return created(roomToApi(room));
  }],
  ['DELETE', /^\/admin\/rooms\/([^/]+)$/, ({ headers, params }) => {
    caller(headers, UserRole.ADMIN);
    const room = state.rooms.find((r) => r.number === params[0]) ?? fail(404, ApiErrorCode.NOT_FOUND);
    room.isActive = false;
    room.deactivatedAt = now();
    return ok(roomToApi(room));
  }],
  ['POST', /^\/admin\/rooms\/([^/]+)\/qr$/, ({ headers, params }) => {
    caller(headers, UserRole.ADMIN);
    const room = state.rooms.find((r) => r.number === params[0] && r.isActive) ?? fail(404, ApiErrorCode.NOT_FOUND);
    const qrToken = `${btoa(room.number).replace(/=+$/, '')}.mock-signature`;
    return ok({ roomNumber: room.number, qrToken, link: `https://qrest.example.com/g/${qrToken}` });
  }],
  ['GET', /^\/admin\/rooms\/([^/]+)\/qr\.png$/, async ({ headers, params }) => {
    caller(headers, UserRole.ADMIN);
    if (!state.rooms.some((r) => r.number === params[0] && r.isActive)) fail(404, ApiErrorCode.NOT_FOUND);
    return ok(await mockPng(`Room ${params[0]}`, 'qr', params[0]));
  }],
  ['GET', /^\/admin\/staff$/, ({ headers }) => {
    caller(headers, UserRole.ADMIN);
    return ok({ staff: state.accounts.map(publicAccount) });
  }],
  ['POST', /^\/admin\/staff$/, ({ headers, body }) => {
    caller(headers, UserRole.ADMIN);
    const username = String(body.username ?? '').trim();
    const role = exactRole(body.role);
    const errors: Record<string, FieldErrorCode> = {};
    if (!username) errors.username = FieldErrorCode.REQUIRED;
    if (!role) errors.role = body.role === undefined ? FieldErrorCode.REQUIRED : FieldErrorCode.INVALID;
    if (!body.password) errors.password = FieldErrorCode.REQUIRED;
    if (role === UserRole.STAFF && !body.departmentId) errors.departmentId = FieldErrorCode.REQUIRED;
    else if (role === UserRole.STAFF && !departmentExists(body.departmentId)) errors.departmentId = FieldErrorCode.UNKNOWN_DEPARTMENT;
    if (Object.keys(errors).length || !role) invalid(errors);
    if (state.accounts.some((a) => a.username === username)) fail(409, ApiErrorCode.ALREADY_EXISTS);
    const account: MockAccount = {
      id: `user-${username}`,
      username,
      role,
      departmentId: role === UserRole.STAFF ? String(body.departmentId) : null,
      isActive: true,
      deactivatedAt: null,
      password: String(body.password),
    };
    state.accounts.push(account);
    return created(publicAccount(account));
  }],
  ['PATCH', /^\/admin\/staff\/([^/]+)$/, ({ headers, params, body }) => {
    caller(headers, UserRole.ADMIN);
    const account = state.accounts.find((a) => a.username === params[0]) ?? fail(404, ApiErrorCode.NOT_FOUND);
    const role = body.role === undefined ? account.role : exactRole(body.role) ?? invalid({ role: FieldErrorCode.INVALID });
    const department = body.departmentId === undefined ? account.departmentId : body.departmentId;
    if (role === UserRole.STAFF && !department) invalid({ departmentId: FieldErrorCode.REQUIRED });
    if (role === UserRole.STAFF && !departmentExists(department)) invalid({ departmentId: FieldErrorCode.UNKNOWN_DEPARTMENT });
    if (account.role === UserRole.ADMIN && role !== UserRole.ADMIN && activeAdmins().length <= 1) fail(409, ApiErrorCode.LAST_ADMIN);
    account.role = role;
    account.departmentId = role === UserRole.STAFF ? String(department) : null;
    return ok(publicAccount(account));
  }],
  ['POST', /^\/admin\/staff\/([^/]+)\/deactivate$/, ({ headers, params }) => {
    caller(headers, UserRole.ADMIN);
    const account = state.accounts.find((a) => a.username === params[0]) ?? fail(404, ApiErrorCode.NOT_FOUND);
    if (account.role === UserRole.ADMIN && account.isActive && activeAdmins().length <= 1) fail(409, ApiErrorCode.LAST_ADMIN);
    const owned = state.open.filter(
      (r) => r.assignedStaffId === account.id && (r.status === RequestStatus.ASSIGNED || r.status === RequestStatus.IN_PROGRESS),
    );
    if (owned.length) {
      // openRequestJson in admin-json.ts: { id, status, room }.
      fail(409, ApiErrorCode.HAS_OPEN_REQUESTS, { openRequests: owned.map((r) => ({ id: r.id, status: r.status, room: r.roomNumber })) });
    }
    account.isActive = false; // refresh then fails too: it checks that the account is active
    account.deactivatedAt = now();
    return ok(publicAccount(account));
  }],
  ['POST', /^\/admin\/staff\/([^/]+)\/password$/, ({ headers, params, body }) => {
    caller(headers, UserRole.ADMIN);
    const account = state.accounts.find((a) => a.username === params[0]) ?? fail(404, ApiErrorCode.NOT_FOUND);
    if (!body.password) invalid({ password: FieldErrorCode.REQUIRED });
    account.password = String(body.password);
    return ok();
  }],

  // The departments for the category and account forms (components.md section 4, "Admin lists").
  ['GET', /^\/departments$/, ({ headers }) => {
    caller(headers);
    return ok({ departments });
  }],
];

const MOCK_DELAY_MS = 200;

/** Answer one request of api.ts, as the API would. */
export async function handle(url: string, init: RequestInit): Promise<Response> {
  // A fixed delay, so the screens show their loading state as against a real network.
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
  const parsed = new URL(url, window.location.origin);
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  let body: Json = {};
  try {
    body = typeof init.body === 'string' ? (JSON.parse(init.body) as Json) : {};
  } catch {
    return toResponse(new Answer(400, { code: ApiErrorCode.VALIDATION_FAILED, message: 'Bad request' }));
  }
  for (const [routeMethod, pattern, handler] of routes) {
    const match = routeMethod === method ? parsed.pathname.match(pattern) : null;
    if (!match) continue;
    try {
      return toResponse(await handler({ params: match.slice(1).map(decodeURIComponent), query: parsed.searchParams, body, headers }));
    } catch (error) {
      if (error instanceof Answer) return toResponse(error);
      throw error;
    }
  }
  return toResponse(new Answer(404, { code: ApiErrorCode.NOT_FOUND, message: 'Not found' }));
}

// ---------------------------------------------------------------- hotel life

let timers: ReturnType<typeof setInterval>[] = [];
let nextIncoming = 0;
let counter = 1;

function addGuestRequest(): void {
  const template = incomingRequests[nextIncoming++ % incomingRequests.length];
  const category = categoryById(template.categoryId)!;
  const request: MockRequest = {
    id: `req-new-${counter++}`,
    roomNumber: template.roomNumber,
    description: template.description,
    status: RequestStatus.CREATED,
    priority: template.priority,
    categoryId: category.id,
    departmentId: category.departmentId,
    assignee: null,
    assignedStaffId: null,
    assignedAt: null,
    targetMinutes: category.targetMinutes,
    createdAt: now(),
    firstAssignedAt: null,
    startedAt: null,
    completedAt: null,
    cancelledAt: null,
    slaAlertedAt: null,
    hasPhoto: false,
    suggestion: { categoryId: category.id, priority: template.priority, assignee: null },
  };
  state.open.push(request);
  fakeRealtime.emit(RealtimeEvent.REQUEST_CREATED, { request: toApi(request) as { id: string } & Json });
}

/** A colleague (hkB) claims the oldest CREATED housekeeping request. */
function colleagueClaims(): void {
  const request = state.open
    .filter((r) => r.status === RequestStatus.CREATED && r.departmentId === 'housekeeping')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
  if (!request) return;
  request.status = RequestStatus.ASSIGNED;
  request.assignee = 'hkB';
  request.assignedStaffId = 'user-hkB';
  request.assignedAt = now();
  request.firstAssignedAt ??= request.assignedAt;
  publishUpdated(request);
}

/** SlaService.checkBreaches: one alert per request (US-RT-06). */
function checkBreaches(): void {
  for (const request of state.open) {
    if (!request.slaAlertedAt && breached(request)) {
      request.slaAlertedAt = now();
      fakeRealtime.emit(RealtimeEvent.SLA_BREACHED, { id: request.id, roomNumber: request.roomNumber, categoryId: request.categoryId });
    }
  }
}

fakeRealtime.onState((connection) => {
  timers.forEach(clearInterval);
  timers = [];
  if (connection !== 'connected') return;
  setTimeout(checkBreaches, 1000);
  timers.push(setInterval(checkBreaches, 10_000));
  timers.push(setInterval(addGuestRequest, 75_000));
});

/** By hand, in the browser console: qrestMock.newRequest(), .colleagueClaims(), .reconnect(). */
(window as unknown as { qrestMock: object }).qrestMock = {
  newRequest: addGuestRequest,
  colleagueClaims,
  reconnect: () => fakeRealtime.simulateReconnect(),
};

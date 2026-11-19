/**
 * Names that apps/api and apps/web must agree on (docs/design/arch/components.md,
 * sections 1 and 4). Both sides import them at build time, so a renamed value
 * breaks the build instead of a running screen.
 *
 * The enum values are those of docs/design/class/entities.puml. The Prisma schema
 * declares the same enums for the database; if one changes, both change in the
 * same pull request.
 *
 * Written as `as const` objects with a matching union type instead of TypeScript
 * `enum`: the values stay plain strings in JSON and in the database, and the web
 * app can compare them without importing runtime enum code.
 */

export const RequestStatus = {
  CREATED: 'CREATED',
  ASSIGNED: 'ASSIGNED',
  IN_PROGRESS: 'IN_PROGRESS',
  DONE: 'DONE',
  RATED: 'RATED',
  CANCELLED: 'CANCELLED',
} as const;
export type RequestStatus = (typeof RequestStatus)[keyof typeof RequestStatus];

export const RequestPriority = {
  LOW: 'LOW',
  NORMAL: 'NORMAL',
  HIGH: 'HIGH',
} as const;
export type RequestPriority = (typeof RequestPriority)[keyof typeof RequestPriority];

export const UserRole = {
  STAFF: 'STAFF',
  MANAGER: 'MANAGER',
  ADMIN: 'ADMIN',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const ActorType = {
  GUEST: 'GUEST',
  STAFF: 'STAFF',
  MANAGER: 'MANAGER',
  ADMIN: 'ADMIN',
  SYSTEM: 'SYSTEM',
} as const;
export type ActorType = (typeof ActorType)[keyof typeof ActorType];

export const TriageSource = {
  LLM: 'LLM',
  RULES: 'RULES',
  NONE: 'NONE',
} as const;
export type TriageSource = (typeof TriageSource)[keyof typeof TriageSource];

/** Real-time event names (components.md, section 4). */
export const RealtimeEvent = {
  REQUEST_CREATED: 'request.created',
  REQUEST_UPDATED: 'request.updated',
  SLA_BREACHED: 'sla.breached',
} as const;
export type RealtimeEvent = (typeof RealtimeEvent)[keyof typeof RealtimeEvent];

/** Socket.IO namespace for staff screens (components.md, section 4). */
export const STAFF_NAMESPACE = '/staff';

/** A dashboard average with nothing to measure is "no data", never 0 (D-DASH-2). */
export const NO_DATA = 'no data';
export type DashboardAverage = number | typeof NO_DATA;

/** Header that carries the request id of a log line (US-CICD-04). */
export const REQUEST_ID_HEADER = 'X-Request-Id';

/**
 * Error codes of the API (D-I18N-3). Every error response has the body
 * `{ code, message }`: `code` is one of these values and the Web app turns it into
 * a sentence in the selected language; `message` is an English text for logs and
 * developers, never shown to a user as it is. Some errors add fields (for example
 * `errors` per form field); those are documented where they are thrown.
 *
 * A code names what went wrong for the caller, not the HTTP status: one status
 * (401) has several codes, so the Web app can tell "wrong password" from
 * "your session has expired".
 */
export const ApiErrorCode = {
  /** 400: the body or the query is not valid. */
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  /** 401 on log in: unknown username, wrong password or deactivated account (one code, US-AUTH-01 1.2). */
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  /** 401: the access token is missing, malformed, expired or wrongly signed. */
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  /** 401 on refresh: the refresh token is invalid, expired, revoked or its account is deactivated. */
  REFRESH_TOKEN_INVALID: 'REFRESH_TOKEN_INVALID',
  /**
   * 401 on a guest route: the QR token is malformed, wrongly signed, or its room was
   * removed (US-QR-01 1.2 to 1.4). One code for all, the guest can only scan again.
   */
  QR_TOKEN_INVALID: 'QR_TOKEN_INVALID',
  /**
   * 403 on a guest route: the request belongs to another room (D-QR-1) or was
   * finished more than 24 hours ago (D-QR-3). One code for both.
   */
  REQUEST_NOT_VISIBLE: 'REQUEST_NOT_VISIBLE',
  /** 403: a staff member acting on a request of another department (US-LC-02 2.2). */
  OTHER_DEPARTMENT: 'OTHER_DEPARTMENT',
  /** 403: only the staff member who holds the request may do this (US-LC-03 3.3). */
  NOT_REQUEST_OWNER: 'NOT_REQUEST_OWNER',
  /** 403: the change exists, but not for this kind of caller (for example a guest cancelling IN_PROGRESS, D-2). */
  ACTOR_NOT_ALLOWED: 'ACTOR_NOT_ALLOWED',
  /**
   * 409: the request is not in a state that allows this change (transition table),
   * or another change came first (two claims at once, US-LC-02 2.3). Read the request again.
   */
  INVALID_TRANSITION: 'INVALID_TRANSITION',
  /** 409: a room number, username or category name (nameEN) that is already used (US-ADMIN-01 1.2, US-ADMIN-02 2.2). */
  ALREADY_EXISTS: 'ALREADY_EXISTS',
  /** 409: the change would leave no active admin (US-ADMIN-02 2.7). */
  LAST_ADMIN: 'LAST_ADMIN',
  /**
   * 409: the account or category still has requests in ASSIGNED or IN_PROGRESS
   * (D-ADMIN-2). The answer lists them in `openRequests`, so the admin knows what
   * a manager must reassign or cancel first.
   */
  HAS_OPEN_REQUESTS: 'HAS_OPEN_REQUESTS',
  /** 403: the role of the caller may not use this route. */
  FORBIDDEN_ROLE: 'FORBIDDEN_ROLE',
  /** 404: the route or the resource does not exist. */
  NOT_FOUND: 'NOT_FOUND',
  /**
   * 503: the photo storage did not answer. On create, nothing is saved and the
   * guest may send the form again (components.md 5.3).
   */
  PHOTO_STORAGE_UNAVAILABLE: 'PHOTO_STORAGE_UNAVAILABLE',
  /** 501: the route is designed but not built yet. */
  NOT_IMPLEMENTED: 'NOT_IMPLEMENTED',
  /** Any other error the API did not expect (500 and statuses without a code of their own). */
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;
export type ApiErrorCode = (typeof ApiErrorCode)[keyof typeof ApiErrorCode];

/**
 * Reason of one invalid field in a VALIDATION_FAILED answer:
 * `{ code: 'VALIDATION_FAILED', errors: { <field>: FieldErrorCode } }`.
 * The Web app shows a sentence per field (D-I18N-3).
 */
export const FieldErrorCode = {
  REQUIRED: 'REQUIRED',
  /** Not the expected type or format. */
  INVALID: 'INVALID',
  TOO_LONG: 'TOO_LONG',
  /** No active category with this id (US-FORM-01). */
  UNKNOWN_CATEGORY: 'UNKNOWN_CATEGORY',
  /** Photo is not JPEG, PNG or WebP (D-FORM-3). */
  UNSUPPORTED_TYPE: 'UNSUPPORTED_TYPE',
  /** Photo is larger than 5 MB (D-FORM-3). */
  TOO_LARGE: 'TOO_LARGE',
  /** No department with this id. */
  UNKNOWN_DEPARTMENT: 'UNKNOWN_DEPARTMENT',
  /** No active room with this number (the PDF of several rooms lists them in `unknownRooms`). */
  UNKNOWN_ROOM: 'UNKNOWN_ROOM',
  /** No STAFF account with this id (dashboard filter). */
  UNKNOWN_STAFF: 'UNKNOWN_STAFF',
  /** The end date is before the start date (US-DASH-06 6.4). */
  BEFORE_FROM: 'BEFORE_FROM',
} as const;
export type FieldErrorCode = (typeof FieldErrorCode)[keyof typeof FieldErrorCode];

/** Body of every error response (D-I18N-3). */
export interface ApiErrorBody {
  code: ApiErrorCode;
  message: string;
}

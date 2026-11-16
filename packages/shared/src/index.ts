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

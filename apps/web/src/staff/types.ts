/**
 * Shapes the staff, manager and admin screens work with.
 *
 * They follow components.md section 4 and the assertions of
 * tests/functional/US-LC-*, US-DASH-*, US-ADMIN-*, US-AUTH-*. Where the two
 * disagree (for example `assignee` username in the tests and `assignedStaffId`
 * in components.md), both fields are kept and api.real.ts fills what the API sends.
 * Enum values come only from @qrest/shared.
 */
import type { DashboardAverage, RequestPriority, RequestStatus, UserRole } from '@qrest/shared';

/** The logged-in user, from the login answer or the access token claims (sub, role, departmentId). */
export interface SessionUser {
  id: string;
  username: string;
  role: UserRole;
  /** Department id or name; null for MANAGER and ADMIN. */
  departmentId: string | null;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  user?: SessionUser;
}

export interface Department {
  id: string;
  /** Stored name, e.g. housekeeping, technical, roomService. Shown through the message catalogue. */
  name: string;
}

export interface Category {
  id: string;
  nameTr: string;
  nameEn: string;
  departmentId: string;
  targetMinutes: number;
  isActive: boolean;
  /** Number of requests, all time (admin list only). */
  requestCount?: number;
}

export interface Suggestion {
  categoryId: string | null;
  categoryKey: string | null;
  priority: RequestPriority | null;
  /** Suggested assignee username; never assigns (D-3). */
  assignee: string | null;
}

/** A request as the staff queue and the request details show it. */
export interface StaffRequest {
  id: string;
  roomNumber: string;
  /** Exactly as the guest wrote it; never translated (D-I18N-2). */
  description: string;
  status: RequestStatus;
  priority: RequestPriority;
  categoryId: string;
  /** The API's readable `category` next to the id: the category's English name (Category.nameEN). */
  categoryKey: string | null;
  departmentId: string;
  /** Username of the owner, next to assignedStaffId; null when nobody holds it. */
  assignee: string | null;
  assignedStaffId: string | null;
  /** Time of the last assignment, from RequestHistory ("Claimed by X at 14:49", mockup 05). */
  assignedAt: string | null;
  /** Target stored on the request when it was created (D-ADMIN-3). */
  targetMinutes: number;
  createdAt: string;
  firstAssignedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  slaBreached: boolean;
  hasPhoto: boolean;
  suggestion: Suggestion | null;
  /** The suggested category is not the one the guest chose (US-AI-02 2.2). */
  suggestedCategoryDiffers: boolean;
  /** From the history (US-LC-10 10.2); only on GET /requests/:id. */
  metrics: { firstResponseMs: number | null; resolutionMs: number | null } | null;
}

export interface DashboardFilter {
  /** YYYY-MM-DD, hotel local time. Empty means the default (last 7 days). */
  from?: string;
  to?: string;
  /** Category id, or empty for all. */
  category?: string;
  /** Staff username, or empty for all. */
  staff?: string;
}

export interface DashboardMetrics {
  totalRequests: number;
  firstResponseMinutes: DashboardAverage;
  /** Number of requests the first response average is computed from (shown when the API sends it). */
  firstResponseCount?: number;
  resolutionMinutes: DashboardAverage;
  resolutionCount?: number;
  /** Requests per category, keyed by the category's English name (cancelled included). */
  categoryDistribution: Record<string, number>;
  /** Requests per hour "0" to "23", hotel local time. */
  peakHours: Record<string, number>;
  satisfaction: { average: DashboardAverage; count: number };
  sla: { breachRatePercent: DashboardAverage; breached: number; total: number };
  appliedFilters: {
    from?: string;
    to?: string;
    rangeDays?: number;
    category: string;
    staff: string;
  };
}

export interface StaffPerformanceRow {
  id?: string;
  username: string;
  departmentId?: string | null;
  completed: number;
  avgClaimToDoneMinutes: DashboardAverage;
  avgRating: DashboardAverage;
  ratingCount?: number;
  openNow?: number;
  isActive?: boolean;
}

export interface Room {
  number: string;
  isActive: boolean;
  requestCount?: number;
  deactivatedAt?: string | null;
}

export interface StaffAccount {
  id?: string;
  username: string;
  role: UserRole;
  departmentId: string | null;
  isActive: boolean;
  openRequests?: number;
  deactivatedAt?: string | null;
}

export interface NewStaffAccount {
  username: string;
  role: UserRole;
  departmentId: string | null;
  password: string;
}

export interface NewCategory {
  nameTr: string;
  nameEn: string;
  departmentId: string;
  targetMinutes: number;
}

export interface QrLink {
  qrToken: string;
  link: string;
}

/** One open request named in a 409 when an account still owns work (D-ADMIN-2). */
export interface OpenRequestRef {
  id: string;
  roomNumber?: string;
  status?: RequestStatus;
}

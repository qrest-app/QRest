/**
 * Shapes the staff, manager and admin screens work with.
 *
 * They follow components.md section 4; api.ts turns the API's answers into
 * them. Enum values come only from @qrest/shared.
 */
import type { DashboardAverage, RequestPriority, RequestStatus, UserRole } from '@qrest/shared';

/** The logged-in user, from the login answer or the access token claims (sub, role, departmentId). */
export interface SessionUser {
  id: string;
  username: string;
  role: UserRole;
  /** Department id; null for MANAGER and ADMIN. */
  departmentId: string | null;
}

/** Answer of POST /auth/login (AuthService.login): the two tokens, nothing else. */
export interface TokenPair {
  accessToken: string;
  refreshToken: string;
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

/** Query of GET /dashboard/metrics and /dashboard/staff: ids, never names (parseDashboardFilter). */
export interface DashboardFilter {
  /** YYYY-MM-DD, hotel local time. Empty means the default (last 7 days). */
  from?: string;
  to?: string;
  /** Category id, or empty for all. */
  categoryId?: string;
  /** Id of a STAFF account, or empty for all. */
  staffId?: string;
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
  /** The filter the API used: ids, with the readable keys `category` (nameEN) and `staff` (username), or 'all'. */
  appliedFilters: {
    from?: string;
    to?: string;
    rangeDays?: number;
    timeZone?: string;
    categoryId: string | null;
    category: string;
    staffId: string | null;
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

/** One open request named in a 409 HAS_OPEN_REQUESTS (D-ADMIN-2), as openRequestJson in admin-json.ts sends it. */
export interface OpenRequestRef {
  id: string;
  /** Room number (Room.roomNumber). */
  room?: string;
  status?: RequestStatus;
}

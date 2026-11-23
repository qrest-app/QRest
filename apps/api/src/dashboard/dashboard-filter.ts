import { FieldErrorCode } from '@qrest/shared';
import { isUuid } from '../common/uuid';
import { FieldErrors } from '../common/validation';

/** Default view: the last 7 days, today included (US-DASH-06 6.5). */
export const DEFAULT_RANGE_DAYS = 7;
/** Longest range: a bound for D-DASH-4 (2 s), not a business rule. */
const MAX_RANGE_DAYS = 366;

/** A checked filter. Dates are days of the hotel's calendar, "YYYY-MM-DD", both ends included. */
export interface DashboardFilter {
  from: string;
  to: string;
  rangeDays: number;
  categoryId: string | null;
  staffId: string | null;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/** "YYYY-MM-DD" -> days since 1970-01-01, or null for a date that does not exist (2026-02-30). */
function toDayNumber(value: string): number | null {
  if (!DATE.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const back = new Date(ms);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) return null;
  return ms / DAY_MS;
}

function fromDayNumber(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/** Today's date in the hotel's time zone, "YYYY-MM-DD" (the en-CA format is exactly that). */
export function hotelToday(timeZone: string, now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/**
 * Reads `?from&to&categoryId&staffId` (see-dashboard.puml, "check the filter").
 * Query parameter names follow the rule for what a client sends: ids, not names
 * (decision of Güney); the tests still send `category` and `staff`.
 * - No dates: the last 7 days up to today. Only `to`: the 7 days ending on it.
 *   Only `from`: from it up to today.
 * - `to` before `from`: 400 with `errors.to = BEFORE_FROM` (US-DASH-06 6.4).
 * Whether the ids exist is checked by DashboardService (it needs the database).
 */
export function parseDashboardFilter(query: Record<string, unknown>, today: string): DashboardFilter {
  const errors = new FieldErrors('query');
  const day = (field: 'from' | 'to'): number | null => {
    const value = query[field];
    if (value === undefined || value === '') return null;
    const n = typeof value === 'string' ? toDayNumber(value) : null;
    if (n === null) errors.add(field, FieldErrorCode.INVALID);
    return n;
  };
  const id = (field: 'categoryId' | 'staffId'): string | null => {
    const value = query[field];
    if (value === undefined || value === '') return null;
    if (!isUuid(value)) {
      errors.add(field, field === 'categoryId' ? FieldErrorCode.UNKNOWN_CATEGORY : FieldErrorCode.UNKNOWN_STAFF);
      return null;
    }
    return value;
  };

  let from = day('from');
  let to = day('to');
  const categoryId = id('categoryId');
  const staffId = id('staffId');
  errors.throwIfAny();

  const todayN = toDayNumber(today)!;
  to ??= todayN;
  from ??= to - (DEFAULT_RANGE_DAYS - 1);
  if (to < from) errors.add('to', FieldErrorCode.BEFORE_FROM);
  else if (to - from + 1 > MAX_RANGE_DAYS) errors.add('to', FieldErrorCode.TOO_LONG);
  errors.throwIfAny();

  return { from: fromDayNumber(from), to: fromDayNumber(to), rangeDays: to - from + 1, categoryId, staffId };
}

/**
 * Pure date and day-count rules for leave (no database access, unit tested).
 *
 * All dates are calendar dates handled as UTC midnight, so the server's time zone never shifts a day.
 * Business rules (defaults until the company confirms, see the plan doc):
 * - Saturdays, Sundays and public holidays (Holiday table) are not counted.
 * - Half days are a morning or an afternoon.
 * - HOURS (Shift Change Leave only) is part of a single day, counted in hours by the caller, so 0 days here.
 * - Leave year = calendar year; a request across 1 January is split by year.
 */

export type DayPortion = 'FULL_DAY' | 'MORNING' | 'AFTERNOON' | 'HOURS';

const DAY_MS = 86_400_000;

/** '2026-07-15' -> Date at 2026-07-15T00:00:00Z */
export const parseDate = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`);

/** Date -> '2026-07-15' */
export const formatDate = (d: Date): string => d.toISOString().slice(0, 10);

export const isWeekend = (d: Date): boolean => d.getUTCDay() === 0 || d.getUTCDay() === 6;

export interface DayCountInput {
  startDate: string;
  endDate: string;
  /** Single day: FULL_DAY, MORNING, AFTERNOON or HOURS. Range: FULL_DAY or AFTERNOON (start in the afternoon). */
  startPortion: DayPortion;
  /** Range only: FULL_DAY or MORNING (finish at noon). Ignored for a single day. */
  endPortion: DayPortion;
  /** Public holidays as 'YYYY-MM-DD'. */
  holidays: ReadonlySet<string>;
}

export interface DayCountResult {
  totalDays: number;
  /** Days charged to each leave year, e.g. { 2026: 1.5, 2027: 2 }. */
  byYear: Record<number, number>;
  /** Each counted working day and how much of it is used. */
  days: { date: string; amount: number }[];
}

export class LeaveDateError extends Error {}

/** Counts working days for a leave request. Throws LeaveDateError for an invalid combination. */
export function countLeaveDays(input: DayCountInput): DayCountResult {
  const start = parseDate(input.startDate);
  const end = parseDate(input.endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new LeaveDateError('Invalid date');
  }
  if (end < start) throw new LeaveDateError('End date is before start date');
  if ((end.getTime() - start.getTime()) / DAY_MS > 366) {
    throw new LeaveDateError('A request cannot be longer than one year');
  }

  const singleDay = start.getTime() === end.getTime();
  if (!singleDay) {
    if (input.startPortion === 'HOURS' || input.endPortion === 'HOURS') {
      throw new LeaveDateError('Leave by the hour is for a single day only');
    }
    if (input.startPortion === 'MORNING') {
      throw new LeaveDateError('A multi-day request can start with a full day or in the afternoon only');
    }
    if (input.endPortion === 'AFTERNOON') {
      throw new LeaveDateError('A multi-day request can end with a full day or in the morning only');
    }
  }

  const isWorkingDay = (d: Date) => !isWeekend(d) && !input.holidays.has(formatDate(d));
  if (!isWorkingDay(start)) throw new LeaveDateError('The start date is a weekend or public holiday');
  if (!isWorkingDay(end)) throw new LeaveDateError('The end date is a weekend or public holiday');

  const days: { date: string; amount: number }[] = [];
  for (let t = start.getTime(); t <= end.getTime(); t += DAY_MS) {
    const d = new Date(t);
    if (!isWorkingDay(d)) continue;
    let amount = 1;
    if (singleDay) {
      amount = input.startPortion === 'FULL_DAY' ? 1 : input.startPortion === 'HOURS' ? 0 : 0.5;
    } else if (t === start.getTime() && input.startPortion === 'AFTERNOON') {
      amount = 0.5;
    } else if (t === end.getTime() && input.endPortion === 'MORNING') {
      amount = 0.5;
    }
    days.push({ date: formatDate(d), amount });
  }

  const byYear: Record<number, number> = {};
  for (const { date, amount } of days) {
    const year = Number(date.slice(0, 4));
    byYear[year] = (byYear[year] ?? 0) + amount;
  }
  const totalDays = days.reduce((sum, d) => sum + d.amount, 0);
  return { totalDays, byYear, days };
}

/**
 * Annual Leave entitlement for a leave year (proposal section 11).
 * - 6 days with under 3 full years of service on 1 January, 8 days with 3 or more.
 * - Joined during the year: prorated from the joining month (joining month counts in full),
 *   6 x remaining months / 12, rounded down.
 * - Joined after the year: 0.
 */
export function annualEntitlement(startDate: Date, year: number): number {
  const startYear = startDate.getUTCFullYear();
  if (startYear > year) return 0;

  if (startYear === year) {
    const remainingMonths = 12 - startDate.getUTCMonth(); // getUTCMonth: Jan = 0
    return Math.floor((6 * remainingMonths) / 12);
  }

  return completedYearsOfService(startDate, new Date(Date.UTC(year, 0, 1))) >= 3 ? 8 : 6;
}

/** Full years between startDate and `on` (both calendar dates). */
export function completedYearsOfService(startDate: Date, on: Date): number {
  let years = on.getUTCFullYear() - startDate.getUTCFullYear();
  const anniversaryNotReached =
    on.getUTCMonth() < startDate.getUTCMonth() ||
    (on.getUTCMonth() === startDate.getUTCMonth() && on.getUTCDate() < startDate.getUTCDate());
  if (anniversaryNotReached) years--;
  return Math.max(0, years);
}

import type { CreditStatus } from '@/types/shift';
import type { DayPortion, RequestStatus } from '@/types/leave';

/** 'YYYY-MM-DD' -> '1 Mar 2027' (no time zone shift). */
export const formatDay = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Local Date (from the date picker) -> 'YYYY-MM-DD'. */
export const toIsoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const formatDays = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

const PORTION: Record<DayPortion, string> = { FULL_DAY: '', MORNING: 'morning', AFTERNOON: 'afternoon', HOURS: '' };

/** '1 Mar 2027 (afternoon) – 3 Mar 2027 (morning)' */
export const formatRange = (start: string, end: string, startPortion: DayPortion, endPortion: DayPortion) => {
  if (start === end) return `${formatDay(start)}${PORTION[startPortion] ? ` (${PORTION[startPortion]})` : ''}`;
  const s = `${formatDay(start)}${startPortion === 'AFTERNOON' ? ' (afternoon)' : ''}`;
  const e = `${formatDay(end)}${endPortion === 'MORNING' ? ' (morning)' : ''}`;
  return `${s} – ${e}`;
};

export const STATUS_STYLE: Record<RequestStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-800',
  CANCELLED: 'bg-gray-200 text-gray-700',
};

export const STATUS_LABEL: Record<RequestStatus, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
};

export const formatHours = (h: number) => `${h} ${h === 1 ? 'hour' : 'hours'}`;

/** A leave request's length: hours for hourly Shift Change Leave, otherwise days. */
export const formatLeaveAmount = (r: { totalDays: number; hours: number | null }) =>
  r.hours !== null ? formatHours(r.hours) : formatDays(r.totalDays);

export const CREDIT_STYLE: Record<CreditStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  AVAILABLE: 'bg-green-100 text-green-800',
  RESERVED: 'bg-blue-100 text-blue-800',
  USED: 'bg-gray-200 text-gray-700',
  EXPIRED: 'bg-red-100 text-red-800',
  CANCELLED: 'bg-gray-200 text-gray-500',
};

export const CREDIT_LABEL: Record<CreditStatus, string> = {
  PENDING: 'Pending',
  AVAILABLE: 'Available',
  RESERVED: 'Reserved',
  USED: 'Used',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
};

import type { CreditStatus } from '@/types/shift';
import type { DayPortion, LeaveCategory, RequestStatus } from '@/types/leave';
import { dateLocale, t, tOr } from '@/i18n';

// These helpers read the current language. Components that call them also call useT(), so they re-render on a switch.

/** 'YYYY-MM-DD' -> '1 Mar 2027' / '1 มี.ค. 2570' (no time zone shift). */
export const formatDay = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString(dateLocale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Local Date (from the date picker) -> '1 Mar 2027' in the chosen language. */
export const formatLocalDate = (d: Date) =>
  d.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' });

/** 'YYYY-MM-DD' -> 'Monday' / 'วันจันทร์'. */
export const formatWeekday = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString(dateLocale(), { weekday: 'long', timeZone: 'UTC' });

/** Local Date (from the date picker) -> 'YYYY-MM-DD'. */
export const toIsoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const formatDays = (n: number) => `${n} ${t('unit.days', { count: n })}`;

const portionText = (p: DayPortion) =>
  p === 'MORNING' ? t('portion.morning') : p === 'AFTERNOON' ? t('portion.afternoon') : '';

/** '1 Mar 2027 (afternoon) – 3 Mar 2027 (morning)' */
export const formatRange = (start: string, end: string, startPortion: DayPortion, endPortion: DayPortion) => {
  if (start === end) return `${formatDay(start)}${portionText(startPortion) ? ` (${portionText(startPortion)})` : ''}`;
  const s = `${formatDay(start)}${startPortion === 'AFTERNOON' ? ` (${portionText('AFTERNOON')})` : ''}`;
  const e = `${formatDay(end)}${endPortion === 'MORNING' ? ` (${portionText('MORNING')})` : ''}`;
  return `${s} – ${e}`;
};

export const STATUS_STYLE: Record<RequestStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-800',
  CANCELLED: 'bg-gray-200 text-gray-700',
};

export const statusLabel = (s: RequestStatus) => t(`status.${s}`);

export const formatHours = (h: number) => `${h} ${t('unit.hours', { count: h })}`;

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

export const creditLabel = (s: CreditStatus) => t(`creditStatus.${s}`);

/** Leave type name in the chosen language, by its code; other types keep the name from the database. */
export const leaveTypeName = (lt: { code: string; name: string; category?: LeaveCategory }) =>
  tOr(`leaveType.${lt.code}`, lt.name);

import { useMemo, useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { leaveApi } from '@/api/leave';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useStore } from '@/store';
import StatusBadge from '@/components/StatusBadge';
import type { Holiday, LeaveRequest, RequestStatus } from '@/types/leave';
import { formatLeaveAmount, formatRange, leaveTypeName, statusLabel, toIsoDay } from '@/utils/format';
import { dateLocale, t, useT } from '@/i18n';
import { cn } from '@/lib/utils';

/** Weekday names Sunday to Saturday in the chosen language (4 Jan 1970 was a Sunday): Sun Mon ... / อา จ ... */
const weekdayNames = () =>
  Array.from({ length: 7 }, (_, i) =>
    new Date(Date.UTC(1970, 0, 4 + i)).toLocaleDateString(dateLocale(), {
      weekday: dateLocale() === 'th-TH' ? 'narrow' : 'short',
      timeZone: 'UTC',
    }),
  );

/** Chip and dot colours per status, matching the status badges. */
const CHIP: Record<RequestStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-900 border-amber-300 border-dashed',
  APPROVED: 'bg-green-100 text-green-900 border-green-300',
  REJECTED: 'bg-red-50 text-red-700 border-red-200 line-through',
  CANCELLED: 'bg-gray-100 text-gray-500 border-gray-200 line-through',
};
const DOT: Record<RequestStatus, string> = {
  PENDING: 'bg-amber-400',
  APPROVED: 'bg-green-600',
  REJECTED: 'bg-red-400',
  CANCELLED: 'bg-gray-400',
};

// All date math runs on 'YYYY-MM-DD' strings in UTC, so no time zone can shift a day.
const isoOf = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d));
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return isoOf(d);
};
const isWeekend = (iso: string) => [0, 6].includes(new Date(`${iso}T00:00:00Z`).getUTCDay());

/** What part of the day a request covers on one date: '' for a full day. */
const portionLabel = (r: LeaveRequest, iso: string) => {
  const start = r.startDate.slice(0, 10);
  const end = r.endDate.slice(0, 10);
  if (r.startPortion === 'HOURS') return r.hours !== null ? t('unit.h', { n: r.hours }) : '';
  if (start === end) return r.startPortion === 'MORNING' ? t('cal.am') : r.startPortion === 'AFTERNOON' ? t('cal.pm') : '';
  if (iso === start && r.startPortion === 'AFTERNOON') return t('cal.pm');
  if (iso === end && r.endPortion === 'MORNING') return t('cal.am');
  return '';
};

/** Stable reference, so useQueries only rebuilds the map when holiday data changes. */
const holidayMap = (results: { data?: Holiday[] }[]) => {
  const map = new Map<string, Holiday>();
  results.forEach((q) => q.data?.forEach((h) => map.set(h.date.slice(0, 10), h)));
  return map;
};

type DayEntry = { request: LeaveRequest; portion: string };

/** Month calendar of the signed-in user's own leave requests and the public holidays. */
const LeaveCalendar = () => {
  const { lang } = useT();
  const today = toIsoDay(new Date());
  const [month, setMonth] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const [showClosed, setShowClosed] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  // 6 weeks starting on the Sunday on or before the 1st.
  const days = useMemo(() => {
    const first = utc(month.y, month.m, 1);
    const offset = first.getUTCDay();
    const start = addDays(isoOf(first), -offset);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [month]);
  const monthPrefix = `${month.y}-${String(month.m + 1).padStart(2, '0')}`;

  // Admin and CEO can switch to anyone's calendar, supervisors to their team's; others only see their own.
  const me = useStore((s) => s.user?.id);
  const [viewUserId, setViewUserId] = useState<number | null>(null);
  const { data: people = [] } = useQuery({ queryKey: ['calendar-people'], queryFn: leaveApi.calendarPeople });
  const viewingOther = viewUserId !== null && viewUserId !== me;
  const { data: requests = [], isLoading } = useQuery({
    queryKey: viewingOther ? ['calendar-of', viewUserId] : ['my-requests', 'calendar'],
    queryFn: () => (viewingOther ? leaveApi.calendarFor(viewUserId) : leaveApi.mine()),
  });

  const years = [...new Set([days[0].slice(0, 4), days[41].slice(0, 4)].map(Number))];
  const holidays = useQueries({
    queries: years.map((year) => ({ queryKey: ['holidays', year], queryFn: () => leaveApi.holidays(year) })),
    combine: holidayMap,
  });

  // Leave per day. Weekends and holidays are skipped: they are not leave days.
  const byDay = useMemo(() => {
    const map = new Map<string, DayEntry[]>();
    const first = days[0];
    const last = days[41];
    for (const r of requests) {
      if (!showClosed && (r.status === 'REJECTED' || r.status === 'CANCELLED')) continue;
      const start = r.startDate.slice(0, 10);
      const end = r.endDate.slice(0, 10);
      if (end < first || start > last) continue;
      for (let d = start < first ? first : start; d <= end && d <= last; d = addDays(d, 1)) {
        if (isWeekend(d) || holidays.has(d)) continue;
        const list = map.get(d) ?? [];
        list.push({ request: r, portion: portionLabel(r, d) });
        map.set(d, list);
      }
    }
    return map;
    // lang is not read here, but the AM/PM labels built above are translated, so rebuild on a language switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requests, days, holidays, showClosed, lang]);

  const move = (delta: number) => {
    setSelected(null);
    setMonth(({ y, m }) => {
      const d = utc(y, m + delta, 1);
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
    });
  };
  const goToday = () => {
    setSelected(null);
    setMonth({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 });
  };
  const isCurrentMonth = today.startsWith(monthPrefix);

  const title = utc(month.y, month.m, 1).toLocaleDateString(dateLocale(), { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const selectedEntries = selected ? byDay.get(selected) ?? [] : [];
  const selectedHoliday = selected ? holidays.get(selected) : undefined;

  return (
    <section className="bg-white rounded-xl border border-[#E5E0D6] p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-semibold text-[#2F2F2F]">{viewingOther ? t('cal.titleOf') : t('cal.title')}</h2>
          {people.length > 1 && (
            <Select
              value={String(viewUserId ?? me ?? '')}
              onValueChange={(v) => {
                setSelected(null);
                setViewUserId(Number(v));
              }}
            >
              <SelectTrigger className="h-8 w-[220px] bg-white text-sm" aria-label={t('cal.pickEmployee')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {people.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.id === me ? t('cal.me', { name: `${p.firstName} ${p.lastName}` }) : `${p.firstName} ${p.lastName}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => move(-1)}
            aria-label={t('cal.prev')}
            className="p-1.5 rounded-lg text-[#59554D] hover:bg-[#F5F2EC]"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="min-w-36 text-center font-medium text-[#174C3D]" aria-live="polite">
            {title}
          </div>
          <button
            type="button"
            onClick={() => move(1)}
            aria-label={t('cal.next')}
            className="p-1.5 rounded-lg text-[#59554D] hover:bg-[#F5F2EC]"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={goToday}
            disabled={isCurrentMonth}
            className="ml-1 px-3 py-1 rounded-lg border border-[#E5E0D6] text-sm text-[#357a67] hover:bg-[#F5F2EC] disabled:opacity-40 disabled:hover:bg-transparent"
          >
            {t('cal.today')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 text-xs font-medium text-[#919191] mb-1">
        {weekdayNames().map((w) => (
          <div key={w} className="px-1 py-1 text-center md:text-left">
            {w}
          </div>
        ))}
      </div>

      <div className={cn('grid grid-cols-7 gap-px bg-[#F0ECE4] border border-[#F0ECE4] rounded-lg overflow-hidden', isLoading && 'opacity-60')}>
        {days.map((iso) => {
          const inMonth = iso.startsWith(monthPrefix);
          const holiday = holidays.get(iso);
          const entries = byDay.get(iso) ?? [];
          const weekend = isWeekend(iso);
          const label = [
            holiday ? t('cal.holiday', { name: holiday.name }) : '',
            ...entries.map((e) => `${leaveTypeName(e.request.leaveType)}${e.portion ? ` (${e.portion})` : ''}: ${statusLabel(e.request.status)}`),
          ]
            .filter(Boolean)
            .join('\n');
          return (
            <button
              type="button"
              key={iso}
              onClick={() => setSelected(selected === iso ? null : iso)}
              title={label || undefined}
              className={cn(
                'min-h-14 md:min-h-24 p-1 md:p-1.5 text-left align-top flex flex-col gap-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#357a67]',
                weekend || holiday ? 'bg-[#FAF8F4]' : 'bg-white',
                !inMonth && 'opacity-40',
                selected === iso && 'ring-2 ring-inset ring-[#357a67]',
              )}
            >
              <span
                className={cn(
                  'text-xs md:text-sm w-6 h-6 inline-flex items-center justify-center rounded-full',
                  iso === today ? 'bg-[#174C3D] text-white font-semibold' : holiday ? 'text-red-700 font-medium' : 'text-[#2F2F2F]',
                )}
              >
                {Number(iso.slice(8, 10))}
              </span>
              {holiday && (
                <span className="hidden md:block text-[11px] leading-tight text-red-700 truncate">{holiday.name}</span>
              )}
              {entries.length > 0 && (
                <>
                  {/* Desktop: a chip per request. */}
                  <div className="hidden md:flex flex-col gap-0.5">
                    {entries.slice(0, 2).map((e) => (
                      <span
                        key={e.request.id}
                        className={cn('text-[11px] leading-tight rounded border px-1 py-0.5 truncate', CHIP[e.request.status])}
                      >
                        {leaveTypeName(e.request.leaveType)}
                        {e.portion ? ` · ${e.portion}` : ''}
                      </span>
                    ))}
                    {entries.length > 2 && <span className="text-[11px] text-[#919191]">{t('cal.more', { n: entries.length - 2 })}</span>}
                  </div>
                  {/* Mobile: coloured dots. */}
                  <div className="flex md:hidden gap-0.5 flex-wrap">
                    {entries.map((e) => (
                      <span key={e.request.id} className={cn('w-1.5 h-1.5 rounded-full', DOT[e.request.status])} />
                    ))}
                  </div>
                </>
              )}
              {holiday && <span className="md:hidden w-1.5 h-1.5 rounded-full bg-red-500" />}
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="mt-3 rounded-lg border border-[#E5E0D6] bg-[#FAF8F4] px-3 py-2 text-sm">
          <div className="font-medium text-[#2F2F2F] mb-1">
            {new Date(`${selected}T00:00:00Z`).toLocaleDateString(dateLocale(), {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
              timeZone: 'UTC',
            })}
          </div>
          {selectedHoliday && <div className="text-red-700">{t('cal.publicHoliday', { name: selectedHoliday.name })}</div>}
          {selectedEntries.length === 0 && !selectedHoliday && (
            <div className="text-[#919191]">{isWeekend(selected) ? t('cal.weekend') : t('cal.noLeave')}</div>
          )}
          {selectedEntries.map(({ request: r }) => (
            <div key={r.id} className="flex items-center gap-3 py-1">
              <div className="flex-1 min-w-0">
                <div className="font-medium text-[#2F2F2F]">{leaveTypeName(r.leaveType)}</div>
                <div className="text-xs text-[#59554D]">
                  {formatRange(r.startDate, r.endDate, r.startPortion, r.endPortion)} · {formatLeaveAmount(r)}
                </div>
              </div>
              <StatusBadge status={r.status} />
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#59554D]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded border border-dashed border-amber-300 bg-amber-100" /> {statusLabel('PENDING')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded border border-green-300 bg-green-100" /> {statusLabel('APPROVED')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[#FAF8F4] border border-[#E5E0D6]" />
          <span className="text-red-700">{t('cal.legendHoliday')}</span> {t('cal.legendWeekend')}
        </span>
        <label className="ml-auto inline-flex items-center gap-1.5 cursor-pointer select-none">
          <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} className="accent-[#357a67]" />
          {t('cal.showClosed')}
        </label>
      </div>
    </section>
  );
};

export default LeaveCalendar;

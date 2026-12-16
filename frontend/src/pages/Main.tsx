import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarPlus, ClipboardCheck, Clock } from 'lucide-react';
import { useStore } from '@/store';
import { roleLabel } from '@/types/auth';
import BalanceSummary from '@/components/BalanceSummary';
import LeaveCalendar from '@/components/LeaveCalendar';
import StatusBadge from '@/components/StatusBadge';
import { dashboardApi } from '@/api/dashboard';
import type { LeaveRequest } from '@/types/leave';
import type { ShiftChangeRequest } from '@/types/shift';
import { formatDay, formatHours, formatLeaveAmount, formatRange, leaveTypeName } from '@/utils/format';
import { t, useT } from '@/i18n';

type Row = { key: string; title: string; when: string; status: LeaveRequest['status']; note?: string | null };

const leaveRow = (r: LeaveRequest): Row => ({
  key: `l${r.id}`,
  title: leaveTypeName(r.leaveType),
  when: `${formatRange(r.startDate, r.endDate, r.startPortion, r.endPortion)} · ${formatLeaveAmount(r)}`,
  status: r.status,
  note: r.reviewNote ?? r.cancelReason,
});
const shiftRow = (r: ShiftChangeRequest): Row => ({
  key: `s${r.id}`,
  title: t('shift.claimTitle'),
  when: t('shift.hoursOn', { hours: formatHours(r.hours), date: formatDay(r.workDate) }),
  status: r.status,
  note: r.reviewNote ?? r.cancelReason,
});

const Panel = ({ title, link, children }: { title: string; link?: { to: string; label: string }; children: React.ReactNode }) => (
  <section className="bg-white rounded-xl border border-[#E5E0D6] p-4 md:p-5">
    <div className="flex justify-between items-center mb-3">
      <h2 className="font-semibold text-[#2F2F2F]">{title}</h2>
      {link && (
        <Link to={link.to} className="text-sm text-[#357a67] hover:underline">
          {link.label}
        </Link>
      )}
    </div>
    {children}
  </section>
);

const RowList = ({ rows, empty }: { rows: Row[]; empty: string }) =>
  rows.length === 0 ? (
    <div className="text-sm text-[#919191] py-2">{empty}</div>
  ) : (
    <div className="divide-y divide-[#F0ECE4]">
      {rows.map((r) => (
        <div key={r.key} className="py-2 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-[#2F2F2F]">{r.title}</div>
            <div className="text-xs text-[#59554D]">{r.when}</div>
            {r.note && <div className="text-xs text-[#919191] truncate">{r.note}</div>}
          </div>
          <StatusBadge status={r.status} />
        </div>
      ))}
    </div>
  );

/** Employee dashboard (proposal section 9). Supervisors also see their approval queue and who is off soon. */
const Main = () => {
  const { user } = useStore();
  const { lang } = useT();
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: dashboardApi.get });
  if (!user) return null;

  const pending = data ? [...data.pending.leave.map(leaveRow), ...data.pending.shift.map(shiftRow)] : [];
  const recent = data ? [...data.recent.leave.map(leaveRow), ...data.recent.shift.map(shiftRow)].slice(0, 6) : [];

  return (
    <div className="p-4 md:p-8 max-w-5xl w-full mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#2F2F2F]">{t('main.hello', { name: user.firstName })}</h1>
          <p className="text-[#59554D] mt-1 text-sm">
            {roleLabel(user.role)}
            {user.position ? ` · ${user.position}` : ''}
            {user.supervisor ? ` · ${t('main.supervisor', { name: `${user.supervisor.firstName} ${user.supervisor.lastName}` })}` : ''}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/leave-request"
            className="inline-flex items-center gap-2 bg-[#174C3D] text-white rounded-lg px-4 py-2 text-sm hover:bg-[#0f3a2e]"
          >
            <CalendarPlus className="w-4 h-4" /> {t('main.requestLeave')}
          </Link>
        </div>
      </div>

      {isLoading && <div className="mt-8 text-[#919191]">{t('common.loading')}</div>}
      {data && (
        <>
          <div className="mt-6">
            <BalanceSummary balances={data.balances} year={data.year} credits={{ ...data.credits, credits: [] }} />
          </div>

          {data.credits.expiringSoon.length > 0 && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <Clock className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                {t('main.expiringSoon')}{' '}
                {data.credits.expiringSoon
                  .map((c) => t('main.expiringItem', { hours: formatHours(c.availableHours), date: formatDay(c.validUntil) }))
                  .join(', ')}
                {lang === 'en' ? '.' : ''}{' '}
                <Link to="/leave-request" className="underline font-medium">
                  {t('main.useThem')}
                </Link>
              </div>
            </div>
          )}

          <div className="mt-4">
            <LeaveCalendar />
          </div>

          {data.team && (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Link
                to="/leave-approval"
                className="flex items-center gap-4 rounded-xl border border-[#E5E0D6] bg-white p-5 hover:shadow-md transition-shadow"
              >
                <ClipboardCheck className="w-8 h-8 text-[#357a67]" />
                <div>
                  <div className="text-2xl font-bold text-[#174C3D]">{data.team.pendingApprovals}</div>
                  <div className="text-sm text-[#59554D]">
                    {t('main.waitApproval', { count: data.team.pendingApprovals })}
                  </div>
                </div>
              </Link>
              <Panel title={t('main.teamLeave')}>
                {data.team.upcoming.length === 0 ? (
                  <div className="text-sm text-[#919191]">{t('main.nobodyOff')}</div>
                ) : (
                  <div className="divide-y divide-[#F0ECE4]">
                    {data.team.upcoming.map((r) => (
                      <div key={r.id} className="py-1.5 text-sm flex justify-between gap-3">
                        <span className="font-medium">
                          {r.user.firstName} {r.user.lastName}
                        </span>
                        <span className="text-[#59554D] text-right">
                          {formatRange(r.startDate, r.endDate, r.startPortion, r.endPortion)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>
            </div>
          )}

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Panel title={t('main.pending')} link={{ to: '/my-requests', label: t('main.allRequests') }}>
              <RowList rows={pending} empty={t('main.nothingPending')} />
            </Panel>
            <Panel title={t('main.recent')} link={{ to: '/my-requests', label: t('common.history') }}>
              <RowList rows={recent} empty={t('main.noRecent')} />
            </Panel>
          </div>
        </>
      )}
    </div>
  );
};

export default Main;

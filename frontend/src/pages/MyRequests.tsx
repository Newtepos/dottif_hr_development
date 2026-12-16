import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Paperclip, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import StatusBadge from '@/components/StatusBadge';
import BalanceSummary from '@/components/BalanceSummary';
import TabSelector from '@/components/TabSelector';
import ShiftClaimList from '@/components/ShiftClaimList';
import CreditList from '@/components/CreditList';
import { leaveApi } from '@/api/leave';
import { shiftApi } from '@/api/shift';
import type { LeaveRequest, RequestStatus } from '@/types/leave';
import { apiErrorMessage } from '@/utils/auth';
import { formatDateTime, formatDay, formatDays, formatHours, formatLeaveAmount, formatRange, leaveTypeName } from '@/utils/format';
import { formatYear, useT } from '@/i18n';

const TABS = { leave: 'my.tabLeave', shift: 'my.tabShift', credits: 'my.tabCredits' } as const;
type TabKey = keyof typeof TABS;

const Detail = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <div className="text-xs text-[#919191]">{label}</div>
    <div className="text-sm text-[#2F2F2F]">{children}</div>
  </div>
);

const RequestRow = ({ request, onCancel }: { request: LeaveRequest; onCancel: (r: LeaveRequest) => void }) => {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const r = request;
  return (
    <div className="border-t border-[#F0ECE4] first:border-t-0">
      <button
        className="w-full text-left px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 hover:bg-[#FBF9F5] cursor-pointer"
        onClick={() => setOpen(!open)}
      >
        <div className="flex-1 min-w-[200px]">
          <div className="font-medium text-[#2F2F2F]">{leaveTypeName(r.leaveType)}</div>
          <div className="text-xs text-[#59554D]">{formatRange(r.startDate, r.endDate, r.startPortion, r.endPortion)}</div>
        </div>
        <div className="text-sm text-[#2F2F2F] w-20">{formatLeaveAmount(r)}</div>
        <div className="w-24"><StatusBadge status={r.status} /></div>
        {open ? <ChevronUp className="w-4 h-4 text-[#919191]" /> : <ChevronDown className="w-4 h-4 text-[#919191]" />}
      </button>
      {open && (
        <div className="px-4 pb-4 grid gap-3 sm:grid-cols-2 bg-[#FBF9F5]">
          <Detail label={t('common.submitted')}>{formatDateTime(r.createdAt)}</Detail>
          {r.yearSplits.length > 1 && (
            <Detail label={t('my.chargedTo')}>{r.yearSplits.map((s) => `${formatYear(s.year)}: ${formatDays(s.days)}`).join(', ')}</Detail>
          )}
          {r.creditUsages.length > 0 && (
            <Detail label={t('common.credits')}>
              {r.creditUsages.map((u) => t('credit.from', { hours: formatHours(u.hours), date: formatDay(u.workDate) })).join(', ')}
            </Detail>
          )}
          {r.reason && <Detail label={t('common.reason')}>{r.reason}</Detail>}
          {r.attachments.length > 0 && (
            <Detail label={t('common.attachment')}>
              {r.attachments.map((a) => (
                <a
                  key={a.id}
                  href={leaveApi.attachmentUrl(r.id, a.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline"
                >
                  <Paperclip className="w-3.5 h-3.5" /> {a.originalName}
                </a>
              ))}
            </Detail>
          )}
          {r.reviewer && r.reviewedAt && (
            <Detail label={r.status === 'REJECTED' ? t('my.rejectedBy') : t('my.reviewedBy')}>
              {r.reviewer.firstName} {r.reviewer.lastName}, {formatDateTime(r.reviewedAt)}
            </Detail>
          )}
          {r.reviewNote && <Detail label={t('my.rejectionReason')}>{r.reviewNote}</Detail>}
          {r.cancelledAt && (
            <Detail label={t('my.cancelled')}>
              {formatDateTime(r.cancelledAt)}
              {r.cancelledBy ? ` ${t('common.by', { name: `${r.cancelledBy.firstName} ${r.cancelledBy.lastName}` })}` : ''}
              {r.cancelReason ? `: ${r.cancelReason}` : ''}
            </Detail>
          )}
          {r.status === 'PENDING' && (
            <div className="sm:col-span-2">
              <Button variant="outline" size="sm" onClick={() => onCancel(r)}>
                {t('my.cancelRequest')}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const MyRequests = () => {
  const { t } = useT();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<RequestStatus | 'ALL'>('ALL');
  const [cancelling, setCancelling] = useState<LeaveRequest | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [params, setParams] = useSearchParams();
  const tab: TabKey = (params.get('tab') as TabKey) in TABS ? (params.get('tab') as TabKey) : 'leave';
  const setTab = (key: TabKey) => {
    setParams(key === 'leave' ? {} : { tab: key }, { replace: true });
  };
  const { data: credits } = useQuery({ queryKey: ['my-credits'], queryFn: shiftApi.myCredits });

  const { data: balances } = useQuery({ queryKey: ['my-balances'], queryFn: () => leaveApi.myBalances() });
  const { data: requests, isLoading, error } = useQuery({
    queryKey: ['my-requests', status],
    queryFn: () => leaveApi.mine(status === 'ALL' ? undefined : status),
    enabled: tab === 'leave',
  });

  const cancel = useMutation({
    mutationFn: () => leaveApi.cancel(cancelling!.id, cancelReason.trim() || undefined),
    onSuccess: () => {
      setCancelling(null);
      setCancelReason('');
      queryClient.invalidateQueries({ queryKey: ['my-requests'] });
      queryClient.invalidateQueries({ queryKey: ['my-balances'] });
      queryClient.invalidateQueries({ queryKey: ['my-credits'] });
    },
  });

  return (
    <div className="p-4 md:p-8 max-w-4xl w-full mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-[#2F2F2F]">{t('my.title')}</h1>
        <Button asChild className="bg-[#174C3D] hover:bg-[#0f3a2e]">
          <Link to="/leave-request">
            <Plus /> {t('my.new')}
          </Link>
        </Button>
      </div>

      {balances && (
        <div className="mt-6">
          <BalanceSummary balances={balances.balances} year={balances.year} credits={credits} />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mt-6">
        <TabSelector tab={tab} tabMenu={Object.keys(TABS) as TabKey[]} setActiveTab={setTab} labelOf={(k) => t(TABS[k])} />
        {tab !== 'credits' && (
        <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
          <SelectTrigger className="w-[170px] bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t('common.allStatuses')}</SelectItem>
            <SelectItem value="PENDING">{t('status.PENDING')}</SelectItem>
            <SelectItem value="APPROVED">{t('status.APPROVED')}</SelectItem>
            <SelectItem value="REJECTED">{t('status.REJECTED')}</SelectItem>
            <SelectItem value="CANCELLED">{t('status.CANCELLED')}</SelectItem>
          </SelectContent>
        </Select>
        )}
      </div>

      {tab === 'leave' && (
        <>
          {error && <div className="mt-4 bg-red-100 border border-red-300 text-red-700 px-3 py-2 rounded">{apiErrorMessage(error)}</div>}
          <div className="mt-3 bg-white rounded-xl border border-[#E5E0D6] overflow-hidden">
            {isLoading && <div className="px-4 py-8 text-center text-[#919191]">{t('common.loading')}</div>}
            {requests?.length === 0 && <div className="px-4 py-8 text-center text-[#919191]">{t('my.noRequests')}</div>}
            {requests?.map((r) => <RequestRow key={r.id} request={r} onCancel={setCancelling} />)}
          </div>
        </>
      )}
      {tab === 'shift' && <ShiftClaimList status={status === 'ALL' ? undefined : status} />}
      {tab === 'credits' && credits && (
        <div className="mt-3">
          <CreditList credits={credits.credits} />
        </div>
      )}

      {cancelling && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <h2 className="text-lg font-bold text-[#2F2F2F]">{t('my.cancelTitle')}</h2>
            <p className="text-sm text-[#59554D] mt-2">
              {leaveTypeName(cancelling.leaveType)},{' '}
              {formatRange(cancelling.startDate, cancelling.endDate, cancelling.startPortion, cancelling.endPortion)}.{' '}
              {cancelling.creditUsages.length > 0
                ? t('my.creditsBack')
                : t('my.daysBack', { days: formatDays(cancelling.totalDays) })}
            </p>
            <Textarea
              className="mt-4 text-sm"
              placeholder={t('my.reasonOptional')}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              maxLength={1000}
            />
            {cancel.isError && <div className="mt-3 text-sm text-red-700">{apiErrorMessage(cancel.error)}</div>}
            <div className="flex justify-end gap-2 mt-6">
              <Button variant="outline" onClick={() => setCancelling(null)} disabled={cancel.isPending}>
                {t('my.keep')}
              </Button>
              <Button variant="destructive" onClick={() => cancel.mutate()} disabled={cancel.isPending}>
                {cancel.isPending ? t('my.cancelling') : t('my.cancelRequest')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyRequests;

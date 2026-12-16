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
import { formatDateTime, formatDay, formatDays, formatHours, formatLeaveAmount, formatRange } from '@/utils/format';

const TABS = { leave: 'Leave', shift: 'Shift Change claims', credits: 'Credits' } as const;
type TabKey = keyof typeof TABS;
type TabLabel = (typeof TABS)[TabKey];

const Detail = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <div className="text-xs text-[#919191]">{label}</div>
    <div className="text-sm text-[#2F2F2F]">{children}</div>
  </div>
);

const RequestRow = ({ request, onCancel }: { request: LeaveRequest; onCancel: (r: LeaveRequest) => void }) => {
  const [open, setOpen] = useState(false);
  const r = request;
  return (
    <div className="border-t border-[#F0ECE4] first:border-t-0">
      <button
        className="w-full text-left px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 hover:bg-[#FBF9F5] cursor-pointer"
        onClick={() => setOpen(!open)}
      >
        <div className="flex-1 min-w-[200px]">
          <div className="font-medium text-[#2F2F2F]">{r.leaveType.name}</div>
          <div className="text-xs text-[#59554D]">{formatRange(r.startDate, r.endDate, r.startPortion, r.endPortion)}</div>
        </div>
        <div className="text-sm text-[#2F2F2F] w-20">{formatLeaveAmount(r)}</div>
        <div className="w-24"><StatusBadge status={r.status} /></div>
        {open ? <ChevronUp className="w-4 h-4 text-[#919191]" /> : <ChevronDown className="w-4 h-4 text-[#919191]" />}
      </button>
      {open && (
        <div className="px-4 pb-4 grid gap-3 sm:grid-cols-2 bg-[#FBF9F5]">
          <Detail label="Submitted">{formatDateTime(r.createdAt)}</Detail>
          {r.yearSplits.length > 1 && (
            <Detail label="Charged to">{r.yearSplits.map((s) => `${s.year}: ${formatDays(s.days)}`).join(', ')}</Detail>
          )}
          {r.creditUsages.length > 0 && (
            <Detail label="Credits">
              {r.creditUsages.map((u) => `${formatHours(u.hours)} from ${formatDay(u.workDate)}`).join(', ')}
            </Detail>
          )}
          {r.reason && <Detail label="Reason">{r.reason}</Detail>}
          {r.attachments.length > 0 && (
            <Detail label="Attachment">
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
            <Detail label={r.status === 'REJECTED' ? 'Rejected by' : 'Reviewed by'}>
              {r.reviewer.firstName} {r.reviewer.lastName}, {formatDateTime(r.reviewedAt)}
            </Detail>
          )}
          {r.reviewNote && <Detail label="Rejection reason">{r.reviewNote}</Detail>}
          {r.cancelledAt && (
            <Detail label="Cancelled">
              {formatDateTime(r.cancelledAt)}
              {r.cancelledBy ? ` by ${r.cancelledBy.firstName} ${r.cancelledBy.lastName}` : ''}
              {r.cancelReason ? `: ${r.cancelReason}` : ''}
            </Detail>
          )}
          {r.status === 'PENDING' && (
            <div className="sm:col-span-2">
              <Button variant="outline" size="sm" onClick={() => onCancel(r)}>
                Cancel request
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const MyRequests = () => {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<RequestStatus | 'ALL'>('ALL');
  const [cancelling, setCancelling] = useState<LeaveRequest | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [params, setParams] = useSearchParams();
  const tab: TabKey = (params.get('tab') as TabKey) in TABS ? (params.get('tab') as TabKey) : 'leave';
  const setTab = (label: TabLabel) => {
    const key = (Object.keys(TABS) as TabKey[]).find((k) => TABS[k] === label)!;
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
        <h1 className="text-2xl font-bold text-[#2F2F2F]">My Requests</h1>
        <Button asChild className="bg-[#174C3D] hover:bg-[#0f3a2e]">
          <Link to="/leave-request">
            <Plus /> New request
          </Link>
        </Button>
      </div>

      {balances && (
        <div className="mt-6">
          <BalanceSummary balances={balances.balances} year={balances.year} credits={credits} />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mt-6">
        <TabSelector tab={TABS[tab]} tabMenu={Object.values(TABS)} setActiveTab={setTab} />
        {tab !== 'credits' && (
        <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
          <SelectTrigger className="w-[170px] bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="APPROVED">Approved</SelectItem>
            <SelectItem value="REJECTED">Rejected</SelectItem>
            <SelectItem value="CANCELLED">Cancelled</SelectItem>
          </SelectContent>
        </Select>
        )}
      </div>

      {tab === 'leave' && (
        <>
          {error && <div className="mt-4 bg-red-100 border border-red-300 text-red-700 px-3 py-2 rounded">{apiErrorMessage(error)}</div>}
          <div className="mt-3 bg-white rounded-xl border border-[#E5E0D6] overflow-hidden">
            {isLoading && <div className="px-4 py-8 text-center text-[#919191]">Loading...</div>}
            {requests?.length === 0 && <div className="px-4 py-8 text-center text-[#919191]">No requests yet.</div>}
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
            <h2 className="text-lg font-bold text-[#2F2F2F]">Cancel this request?</h2>
            <p className="text-sm text-[#59554D] mt-2">
              {cancelling.leaveType.name},{' '}
              {formatRange(cancelling.startDate, cancelling.endDate, cancelling.startPortion, cancelling.endPortion)}.{' '}
              {cancelling.creditUsages.length > 0
                ? 'The credit hours go back to your credits if they have not expired.'
                : `The ${formatDays(cancelling.totalDays)} go back to your balance.`}
            </p>
            <Textarea
              className="mt-4 text-sm"
              placeholder="Reason (optional)"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              maxLength={1000}
            />
            {cancel.isError && <div className="mt-3 text-sm text-red-700">{apiErrorMessage(cancel.error)}</div>}
            <div className="flex justify-end gap-2 mt-6">
              <Button variant="outline" onClick={() => setCancelling(null)} disabled={cancel.isPending}>
                Keep request
              </Button>
              <Button variant="destructive" onClick={() => cancel.mutate()} disabled={cancel.isPending}>
                {cancel.isPending ? 'Cancelling...' : 'Cancel request'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyRequests;

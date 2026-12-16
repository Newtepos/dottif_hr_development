import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Paperclip } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import TabSelector from '@/components/TabSelector';
import StatusBadge from '@/components/StatusBadge';
import { approvalsApi } from '@/api/approvals';
import { leaveApi } from '@/api/leave';
import type { LeaveRequest, RequestStatus } from '@/types/leave';
import type { ShiftChangeRequest } from '@/types/shift';
import { apiErrorMessage } from '@/utils/auth';
import { formatDateTime, formatDay, formatHours, formatLeaveAmount, formatRange, leaveTypeName } from '@/utils/format';
import { formatYear, t, useT } from '@/i18n';

type Item = { kind: 'leave'; r: LeaveRequest } | { kind: 'shift'; r: ShiftChangeRequest };
const keyOf = (i: Item) => `${i.kind}-${i.r.id}`;
const nameOf = (i: Item) => `${i.r.user.firstName} ${i.r.user.lastName}`;
const titleOf = (i: Item) => (i.kind === 'leave' ? leaveTypeName(i.r.leaveType) : t('shift.claimTitle'));
const whenOf = (i: Item) =>
  i.kind === 'leave'
    ? `${formatRange(i.r.startDate, i.r.endDate, i.r.startPortion, i.r.endPortion)} · ${formatLeaveAmount(i.r)}`
    : t('shift.hoursOn', { hours: formatHours(i.r.hours), date: formatDay(i.r.workDate) });

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <div className="text-xs text-[#919191]">{label}</div>
    <div className="text-sm text-[#2F2F2F] break-words">{children}</div>
  </div>
);

/** Reason box shared by Reject and Cancel. */
const ReasonForm = ({
  label,
  busy,
  error,
  onSubmit,
  onClose,
}: {
  label: string;
  busy: boolean;
  error: unknown;
  onSubmit: (reason: string) => void;
  onClose: () => void;
}) => {
  const [reason, setReason] = useState('');
  useT();
  return (
    <div className="grid gap-2 mt-3">
      <Textarea
        autoFocus
        placeholder={t('appr.reasonPlaceholder')}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={1000}
        className="bg-white text-sm"
      />
      {!!error && <div className="text-sm text-red-700">{apiErrorMessage(error)}</div>}
      <div className="flex gap-2 justify-end">
        <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>
          {t('common.back')}
        </Button>
        <Button variant="destructive" size="sm" disabled={reason.trim().length < 3 || busy} onClick={() => onSubmit(reason.trim())}>
          {label}
        </Button>
      </div>
    </div>
  );
};

const Detail = ({ item, onDone }: { item: Item; onDone: () => void }) => {
  useT();
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState(false);
  const year = item.kind === 'leave' ? Number(item.r.startDate.slice(0, 4)) : undefined;
  const { data: summary } = useQuery({
    queryKey: ['team-summary', item.r.userId, year],
    queryFn: () => approvalsApi.summary(item.r.userId, year),
  });
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['approvals'] });
    queryClient.invalidateQueries({ queryKey: ['team-summary', item.r.userId] });
  };
  const approve = useMutation({
    mutationFn: () => (item.kind === 'leave' ? approvalsApi.approveLeave(item.r.id) : approvalsApi.approveShift(item.r.id)),
    onSuccess: () => {
      refresh();
      onDone();
    },
  });
  const reject = useMutation({
    mutationFn: (reason: string) =>
      item.kind === 'leave' ? approvalsApi.rejectLeave(item.r.id, reason) : approvalsApi.rejectShift(item.r.id, reason),
    onSuccess: () => {
      refresh();
      onDone();
    },
  });

  const balance = item.kind === 'leave' ? summary?.balances.find((b) => b.leaveType.id === item.r.leaveType.id) : undefined;
  const busy = approve.isPending || reject.isPending;

  return (
    <div className="bg-white/95 rounded-[12px] shadow-md p-6 w-full">
      <div className="text-[#357a67] text-[20px] font-bold">{titleOf(item)}</div>
      <div className="text-sm text-[#59554D]">
        {nameOf(item)}
        {item.r.user.position ? ` · ${item.r.user.position}` : ''}
      </div>
      <div className="h-px bg-[#174C3D] my-4" />
      <div className="grid gap-3">
        {item.kind === 'leave' ? (
          <>
            <Row label={t('appr.dates')}>{whenOf(item)}</Row>
            {item.r.reason && <Row label={t('common.reason')}>{item.r.reason}</Row>}
            {item.r.attachments.length > 0 && (
              <Row label={t('common.attachment')}>
                {item.r.attachments.map((a) => (
                  <a key={a.id} href={leaveApi.attachmentUrl(item.r.id, a.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                    <Paperclip className="w-3.5 h-3.5" /> {a.originalName}
                  </a>
                ))}
              </Row>
            )}
            {item.r.creditUsages.length > 0 ? (
              <Row label={t('appr.paidCredits')}>
                {item.r.creditUsages.map((u) => t('appr.workedOn', { hours: formatHours(u.hours), date: formatDay(u.workDate) })).join(', ')}
              </Row>
            ) : (
              balance && (
                <Row label={t('appr.balanceLabel', { type: leaveTypeName(balance.leaveType), year: formatYear(balance.year) })}>
                  {t('appr.balanceLine', { available: balance.availableDays, pending: balance.reservedDays, used: balance.usedDays })}
                </Row>
              )
            )}
          </>
        ) : (
          <>
            <Row label={t('appr.workDate')}>{formatDay(item.r.workDate)}</Row>
            <Row label={t('appr.extraHours')}>{formatHours(item.r.hours)}</Row>
            {item.r.details && <Row label={t('common.details')}>{item.r.details}</Row>}
            {summary && (
              <Row label={t('appr.currentCredits')}>
                {t('appr.creditsLine', { hours: formatHours(summary.credits.availableHours), n: summary.credits.hoursPerDay })}
              </Row>
            )}
          </>
        )}
        <Row label={t('common.submitted')}>{formatDateTime(item.r.createdAt)}</Row>
      </div>

      {approve.isError && <div className="mt-4 text-sm text-red-700">{apiErrorMessage(approve.error)}</div>}
      {rejecting ? (
        <ReasonForm label={t('appr.rejectRequest')} busy={busy} error={reject.error} onSubmit={(r) => reject.mutate(r)} onClose={() => setRejecting(false)} />
      ) : (
        <div className="flex gap-3 mt-6">
          <button
            onClick={() => setRejecting(true)}
            disabled={busy}
            className="flex-1 h-[40px] rounded-[8px] border border-[#B3261E] text-[#B3261E] cursor-pointer disabled:opacity-50"
          >
            {t('appr.reject')}
          </button>
          <button
            onClick={() => approve.mutate()}
            disabled={busy}
            className="flex-1 h-[40px] rounded-[8px] bg-[#174C3D] text-white cursor-pointer disabled:opacity-50"
          >
            {approve.isPending ? t('appr.approving') : t('appr.approve')}
          </button>
        </div>
      )}
    </div>
  );
};

const Pending = () => {
  useT();
  const [params, setParams] = useSearchParams();
  const { data, isLoading, error } = useQuery({ queryKey: ['approvals', 'pending'], queryFn: approvalsApi.pending });
  const items: Item[] = useMemo(
    () =>
      [
        ...(data?.leave ?? []).map((r) => ({ kind: 'leave', r }) as Item),
        ...(data?.shift ?? []).map((r) => ({ kind: 'shift', r }) as Item),
      ].sort((a, b) => a.r.createdAt.localeCompare(b.r.createdAt)),
    [data],
  );
  // Links in emails open a request directly: ?leave=12 or ?shift=3
  const wanted = params.get('leave') ? `leave-${params.get('leave')}` : params.get('shift') ? `shift-${params.get('shift')}` : null;
  const [selected, setSelected] = useState<string | null>(wanted);
  const current = items.find((i) => keyOf(i) === selected) ?? items[0];

  const select = (i: Item) => {
    setSelected(keyOf(i));
    setParams({ [i.kind]: String(i.r.id) }, { replace: true });
  };

  if (error) return <div className="bg-red-100 border border-red-300 text-red-700 px-3 py-2 rounded">{apiErrorMessage(error)}</div>;
  return (
    <div className="flex flex-col lg:flex-row gap-4 items-start">
      <div className="flex flex-col gap-3 w-full lg:w-[380px] shrink-0">
        {isLoading && <div className="text-center py-6 text-[#59554D]">{t('common.loading')}</div>}
        {!isLoading && items.length === 0 && (
          <div className="bg-white/90 rounded-[12px] p-6 text-center text-[#59554D]">{t('appr.nothing')}</div>
        )}
        {items.map((i) => {
          const active = current && keyOf(current) === keyOf(i);
          return (
            <button
              key={keyOf(i)}
              onClick={() => select(i)}
              className={`text-left rounded-[12px] px-5 py-4 shadow-md cursor-pointer transition-colors ${
                active ? 'bg-[#174C3D] text-white' : 'bg-white/95 text-[#2F2F2F] hover:bg-white'
              }`}
            >
              <div className="flex justify-between gap-2">
                <span className="font-bold">{nameOf(i)}</span>
                <span className={`text-xs ${active ? 'text-[#39F3BE]' : 'text-[#357a67]'}`}>{titleOf(i)}</span>
              </div>
              <div className={`text-xs mt-1 ${active ? 'text-white/80' : 'text-[#59554D]'}`}>{whenOf(i)}</div>
            </button>
          );
        })}
      </div>
      <div className="flex-1 w-full lg:max-w-[460px]">
        {current && <Detail key={keyOf(current)} item={current} onDone={() => setSelected(null)} />}
      </div>
    </div>
  );
};

const History = () => {
  useT();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<RequestStatus | 'ALL'>('ALL');
  const [cancelling, setCancelling] = useState<LeaveRequest | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ['approvals', 'history', status],
    queryFn: () => approvalsApi.history(status === 'ALL' ? undefined : status),
  });
  const cancel = useMutation({
    mutationFn: (reason: string) => approvalsApi.cancelApprovedLeave(cancelling!.id, reason),
    onSuccess: () => {
      setCancelling(null);
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
  const items: Item[] = [
    ...(data?.leave ?? []).map((r) => ({ kind: 'leave', r }) as Item),
    ...(data?.shift ?? []).map((r) => ({ kind: 'shift', r }) as Item),
  ].sort((a, b) =>
    (b.kind === 'leave' ? b.r.startDate : b.r.workDate).localeCompare(a.kind === 'leave' ? a.r.startDate : a.r.workDate),
  );

  return (
    <div className="bg-white/95 rounded-[12px] shadow-md p-4 md:p-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <p className="text-sm text-[#59554D]">{t('appr.historyIntro')}</p>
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
      </div>
      {error && <div className="mt-4 bg-red-100 border border-red-300 text-red-700 px-3 py-2 rounded">{apiErrorMessage(error)}</div>}
      <div className="mt-4 divide-y divide-[#F0ECE4]">
        {isLoading && <div className="py-6 text-center text-[#919191]">{t('common.loading')}</div>}
        {!isLoading && items.length === 0 && <div className="py-6 text-center text-[#919191]">{t('appr.noRequests')}</div>}
        {items.map((i) => (
          <div key={keyOf(i)} className="py-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <div className="flex-1 min-w-[220px]">
                <div className="font-medium text-[#2F2F2F]">
                  {nameOf(i)} · <span className="text-[#357a67]">{titleOf(i)}</span>
                </div>
                <div className="text-xs text-[#59554D]">{whenOf(i)}</div>
                {i.r.reviewNote && <div className="text-xs text-[#B3261E]">{t('common.rejectedNote', { note: i.r.reviewNote })}</div>}
                {i.r.cancelledAt && (
                  <div className="text-xs text-[#919191]">
                    {t('common.cancelledNote')}
                    {i.r.cancelledBy ? ` ${t('common.by', { name: `${i.r.cancelledBy.firstName} ${i.r.cancelledBy.lastName}` })}` : ''}
                    {i.r.cancelReason ? `: ${i.r.cancelReason}` : ''}
                  </div>
                )}
              </div>
              <StatusBadge status={i.r.status} />
              {i.kind === 'leave' && i.r.status === 'APPROVED' && cancelling?.id !== i.r.id && (
                <Button variant="outline" size="sm" onClick={() => setCancelling(i.r)}>
                  {t('appr.cancelLeave')}
                </Button>
              )}
            </div>
            {i.kind === 'leave' && cancelling?.id === i.r.id && (
              <ReasonForm
                label={t('appr.cancelApproved')}
                busy={cancel.isPending}
                error={cancel.error}
                onSubmit={(r) => cancel.mutate(r)}
                onClose={() => setCancelling(null)}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

type Tab = 'Pending' | 'Team history';

const LeaveApproval = () => {
  useT();
  const [tab, setTab] = useState<Tab>('Pending');
  const { data } = useQuery({ queryKey: ['approvals', 'pending'], queryFn: approvalsApi.pending });
  const count = (data?.leave.length ?? 0) + (data?.shift.length ?? 0);

  return (
    <div className="flex-1 bg-[#F6F1E8] px-4 py-6 md:px-8 lg:px-[84px] md:py-[48px]">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h1 className="text-2xl font-bold text-[#2F2F2F]">
            {t('appr.title')}
            {count > 0 && <span className="ml-2 text-base font-medium text-[#357a67]">{t('appr.waiting', { n: count })}</span>}
          </h1>
          <TabSelector
            tab={tab}
            tabMenu={['Pending', 'Team history']}
            setActiveTab={setTab}
            labelOf={(k) => t(k === 'Pending' ? 'appr.tabPending' : 'appr.tabHistory')}
          />
        </div>
        {tab === 'Pending' ? <Pending /> : <History />}
      </div>
    </div>
  );
};

export default LeaveApproval;

import { Fragment, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { leaveApi, type EmployeeBalances } from '@/api/leave';
import type { Balance } from '@/types/leave';
import { apiErrorMessage } from '@/utils/auth';
import { formatDateTime, formatDay, formatDays, formatHours, formatRange, leaveTypeName } from '@/utils/format';
import { formatYear, tOr, useT } from '@/i18n';
import { useStore } from '@/store';

const TYPE_COLUMNS = ['ANNUAL', 'BUSINESS', 'MEDICAL'] as const;

type Selected = { employee: EmployeeBalances; balance: Balance };

const AdjustDialog = ({ selected, onClose }: { selected: Selected; onClose: () => void }) => {
  const { t } = useT();
  const queryClient = useQueryClient();
  const [days, setDays] = useState('');
  const [reason, setReason] = useState('');
  const { employee, balance } = selected;

  const { data: ledger = [] } = useQuery({
    queryKey: ['ledger', balance.id],
    queryFn: () => leaveApi.transactions(balance.id),
  });

  const adjust = useMutation({
    mutationFn: () => leaveApi.adjust(balance.id, Number(days), reason.trim()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['balance-overview'] });
      queryClient.invalidateQueries({ queryKey: ['ledger', balance.id] });
      setDays('');
      setReason('');
    },
  });

  const n = Number(days);
  const valid = days !== '' && n !== 0 && Number.isInteger(n * 2) && reason.trim().length >= 3;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
        <h2 className="text-lg font-bold text-[#2F2F2F]">
          {employee.firstName} {employee.lastName} · {leaveTypeName(balance.leaveType)} {formatYear(balance.year)}
        </h2>
        <p className="text-sm text-[#59554D] mt-1">
          {t('bal.summary', { allocated: balance.allocatedDays, pending: balance.reservedDays, used: balance.usedDays })}{' '}
          <b>{balance.availableDays}</b>
        </p>

        <div className="grid gap-3 mt-5">
          <div className="grid gap-1.5">
            <Label className="text-xs font-bold">{t('bal.adjustLabel')}</Label>
            <Input type="number" step="0.5" value={days} onChange={(e) => setDays(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs font-bold">{t('bal.reasonLabel')}</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
          </div>
          {adjust.isError && <div className="text-sm text-red-700">{apiErrorMessage(adjust.error)}</div>}
          {adjust.isSuccess && <div className="text-sm text-green-700">{t('bal.adjusted')}</div>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              {t('common.close')}
            </Button>
            <Button onClick={() => adjust.mutate()} disabled={!valid || adjust.isPending} className="bg-[#3F3A31]">
              {adjust.isPending ? t('common.saving') : t('bal.apply')}
            </Button>
          </div>
        </div>

        <h3 className="text-sm font-bold text-[#2F2F2F] mt-6">{t('common.history')}</h3>
        <div className="mt-2 border border-[#F0ECE4] rounded-lg divide-y divide-[#F0ECE4] text-sm">
          {ledger.map((tx) => (
            <div key={tx.id} className="px-3 py-2 flex justify-between gap-3">
              <div>
                <div className="font-medium">
                  {tOr(`txType.${tx.type}`, tx.type)}
                  {tx.leaveRequestId ? ` · ${t('ledger.request', { id: tx.leaveRequestId })}` : ''}
                </div>
                <div className="text-xs text-[#919191]">
                  {formatDateTime(tx.createdAt)}
                  {tx.actor ? ` · ${tx.actor.firstName} ${tx.actor.lastName}` : ` · ${t('common.system')}`}
                  {tx.note ? ` · ${tx.note}` : ''}
                </div>
              </div>
              <div className={tx.amount < 0 ? 'text-red-700' : 'text-green-700'}>
                {tx.amount > 0 ? '+' : ''}
                {tx.amount}
              </div>
            </div>
          ))}
          {ledger.length === 0 && <div className="px-3 py-2 text-[#919191]">{t('common.noHistory')}</div>}
        </div>
      </div>
    </div>
  );
};

/** Expanded row: the employee's approved leave dates in the selected year (Admin and CEO). */
const ApprovedLeaveRow = ({ userId, year, colSpan }: { userId: number; year: number; colSpan: number }) => {
  const { t } = useT();
  const { data, isLoading, error } = useQuery({
    queryKey: ['approved-leave', userId, year],
    queryFn: () => leaveApi.approvedLeave(userId, year),
  });
  return (
    <tr className="bg-[#FBF9F5]">
      <td colSpan={colSpan} className="px-4 pb-4 pt-[18px]">
        <div className="text-xs font-bold text-[#3F3A31] mb-2">{t('bal.approvedTitle', { year: formatYear(year) })}</div>
        {isLoading && <div className="text-sm text-[#919191]">{t('common.loading')}</div>}
        {error && <div className="text-sm text-red-700">{apiErrorMessage(error)}</div>}
        {data && data.length === 0 && <div className="text-sm text-[#919191]">{t('bal.noApproved')}</div>}
        {data && data.length > 0 && (
          <div className="border border-[#F0ECE4] rounded-lg divide-y divide-[#F0ECE4] text-sm bg-white">
            {data.map((r) => (
              <div key={r.id} className="px-3 py-2 flex flex-wrap justify-between gap-x-4 gap-y-1">
                <div>
                  <span className="font-medium">{formatRange(r.startDate.slice(0, 10), r.endDate.slice(0, 10), r.startPortion, r.endPortion)}</span>
                  <span className="text-[#59554D]"> · {leaveTypeName(r.leaveType)}</span>
                </div>
                <div className="text-[#59554D] whitespace-nowrap">
                  {r.hours !== null ? formatHours(r.hours) : formatDays(r.daysInYear)}
                  {r.hours === null && r.daysInYear !== r.totalDays && (
                    <span className="text-xs text-[#919191]"> {t('bal.ofTotal', { total: formatDays(r.totalDays) })}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </td>
    </tr>
  );
};

const LeaveBalances = () => {
  const { t } = useT();
  const queryClient = useQueryClient();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const toggle = (id: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const COLS = TYPE_COLUMNS.length + 4;
  // Only admins can allocate or adjust; the CEO sees the same page read-only (the API enforces this too).
  const canEdit = useStore((s) => s.user?.role === 'ADMIN');

  const { data, isLoading, error } = useQuery({
    queryKey: ['balance-overview', year],
    queryFn: () => leaveApi.overview(year),
  });

  const allocate = useMutation({
    mutationFn: () => leaveApi.allocate(year),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['balance-overview'] }),
  });

  return (
    <div className="p-4 md:p-8 max-w-6xl w-full mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#2F2F2F]">{t('bal.title')}</h1>
          <p className="text-sm text-[#59554D]">
            {t(canEdit ? 'bal.intro' : 'bal.introView')}
          </p>
        </div>
        <div className="flex gap-2">
          <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <SelectTrigger className="w-[110px] bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[thisYear - 1, thisYear, thisYear + 1].map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {formatYear(y)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {canEdit && (
            <Button variant="outline" onClick={() => allocate.mutate()} disabled={allocate.isPending}>
              {t('bal.allocate', { year: formatYear(year) })}
            </Button>
          )}
        </div>
      </div>
      {allocate.isSuccess && (
        <div className="mt-3 text-sm text-green-700">
          {allocate.data.created === 0
            ? t('bal.allHave', { year: formatYear(year) })
            : t('bal.created', { n: allocate.data.created, year: formatYear(year) })}
        </div>
      )}
      {error && <div className="mt-4 bg-red-100 border border-red-300 text-red-700 px-3 py-2 rounded">{apiErrorMessage(error)}</div>}

      <div className="mt-6 bg-white rounded-xl border border-[#E5E0D6] overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#F6F1E8] text-left text-[#3F3A31]">
            <tr>
              <th className="px-4 py-3 font-semibold">{t('common.employee')}</th>
              <th className="px-4 py-3 font-semibold">{t('common.startDate')}</th>
              {TYPE_COLUMNS.map((c) => (
                <th key={c} className="px-4 py-3 font-semibold">
                  {t(`bal.col.${c}`)}
                </th>
              ))}
              <th className="px-4 py-3 font-semibold">{t('bal.col.SHIFT')}</th>
              <th className="px-2 py-3 w-10">
                <span className="sr-only">{t('bal.showApproved')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={COLS} className="px-4 py-8 text-center text-[#919191]">{t('common.loading')}</td>
              </tr>
            )}
            {data?.employees.map((e) => (
              <Fragment key={e.id}>
              <tr className="border-t border-[#F0ECE4]">
                <td className="px-4 py-3">
                  <div className="font-medium">
                    {e.firstName} {e.lastName}
                  </div>
                  <div className="text-xs text-[#919191]">{e.position ?? ''}</div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">{formatDay(e.startDate)}</td>
                {TYPE_COLUMNS.map((c) => {
                  const b = e.balances.find((x) => x.leaveType.code === c);
                  return (
                    <td key={c} className="px-4 py-3">
                      {b ? (
                        // CEO (view only): plain numbers, nothing to click.
                        <button
                          className={canEdit ? 'text-left hover:underline cursor-pointer' : 'text-left cursor-default'}
                          onClick={canEdit ? () => setSelected({ employee: e, balance: b }) : undefined}
                          disabled={!canEdit}
                        >
                          <span className="font-semibold">{b.availableDays}</span>
                          <span className="text-[#919191]"> / {b.allocatedDays}</span>
                          {(b.reservedDays > 0 || b.usedDays > 0) && (
                            <div className="text-xs text-[#919191]">
                              {t('bal.pendingUsed', { pending: b.reservedDays, used: b.usedDays })}
                            </div>
                          )}
                        </button>
                      ) : (
                        '-'
                      )}
                    </td>
                  );
                })}
                <td className="px-4 py-3">
                  <span className="font-semibold">{formatHours(e.shiftCredit.availableHours)}</span>
                  {(e.shiftCredit.reservedHours > 0 || e.shiftCredit.usedHours > 0) && (
                    <div className="text-xs text-[#919191]">
                      {t('bal.pendingUsed', { pending: e.shiftCredit.reservedHours, used: e.shiftCredit.usedHours })}
                    </div>
                  )}
                </td>
                <td className="px-2 py-3 text-right">
                  <button
                    className="p-1 rounded hover:bg-[#F6F1E8] cursor-pointer text-[#59554D]"
                    onClick={() => toggle(e.id)}
                    aria-expanded={expanded.has(e.id)}
                    aria-label={t('bal.showApproved')}
                    title={t('bal.showApproved')}
                  >
                    {expanded.has(e.id) ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </td>
              </tr>
              {expanded.has(e.id) && <ApprovedLeaveRow userId={e.id} year={year} colSpan={COLS} />}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {selected && canEdit && (
        <AdjustDialog
          selected={{
            employee: selected.employee,
            // keep the dialog in sync after an adjustment
            balance:
              data?.employees
                .find((e) => e.id === selected.employee.id)
                ?.balances.find((b) => b.id === selected.balance.id) ?? selected.balance,
          }}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
};

export default LeaveBalances;

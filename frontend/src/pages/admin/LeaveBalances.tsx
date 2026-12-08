import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { leaveApi, type EmployeeBalances } from '@/api/leave';
import type { Balance } from '@/types/leave';
import { apiErrorMessage } from '@/utils/auth';
import { formatDateTime, formatDay } from '@/utils/format';

const TYPE_COLUMNS = ['ANNUAL', 'BUSINESS', 'MEDICAL'] as const;
const TYPE_LABEL: Record<(typeof TYPE_COLUMNS)[number], string> = {
  ANNUAL: 'Annual',
  BUSINESS: 'Business',
  MEDICAL: 'Medical',
};

type Selected = { employee: EmployeeBalances; balance: Balance };

const AdjustDialog = ({ selected, onClose }: { selected: Selected; onClose: () => void }) => {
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
          {employee.firstName} {employee.lastName} · {balance.leaveType.name} {balance.year}
        </h2>
        <p className="text-sm text-[#59554D] mt-1">
          Allocated {balance.allocatedDays} · Pending {balance.reservedDays} · Used {balance.usedDays} · Available{' '}
          <b>{balance.availableDays}</b>
        </p>

        <div className="grid gap-3 mt-5">
          <div className="grid gap-1.5">
            <Label className="text-xs font-bold">Adjust allocation (days, e.g. 1, 0.5 or -1)</Label>
            <Input type="number" step="0.5" value={days} onChange={(e) => setDays(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs font-bold">Reason (required, kept in the history)</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
          </div>
          {adjust.isError && <div className="text-sm text-red-700">{apiErrorMessage(adjust.error)}</div>}
          {adjust.isSuccess && <div className="text-sm text-green-700">Adjusted.</div>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button onClick={() => adjust.mutate()} disabled={!valid || adjust.isPending} className="bg-[#3F3A31]">
              {adjust.isPending ? 'Saving...' : 'Apply adjustment'}
            </Button>
          </div>
        </div>

        <h3 className="text-sm font-bold text-[#2F2F2F] mt-6">History</h3>
        <div className="mt-2 border border-[#F0ECE4] rounded-lg divide-y divide-[#F0ECE4] text-sm">
          {ledger.map((t) => (
            <div key={t.id} className="px-3 py-2 flex justify-between gap-3">
              <div>
                <div className="font-medium">
                  {t.type}
                  {t.leaveRequestId ? ` · request #${t.leaveRequestId}` : ''}
                </div>
                <div className="text-xs text-[#919191]">
                  {formatDateTime(t.createdAt)}
                  {t.actor ? ` · ${t.actor.firstName} ${t.actor.lastName}` : ' · system'}
                  {t.note ? ` · ${t.note}` : ''}
                </div>
              </div>
              <div className={t.amount < 0 ? 'text-red-700' : 'text-green-700'}>
                {t.amount > 0 ? '+' : ''}
                {t.amount}
              </div>
            </div>
          ))}
          {ledger.length === 0 && <div className="px-3 py-2 text-[#919191]">No history yet.</div>}
        </div>
      </div>
    </div>
  );
};

const LeaveBalances = () => {
  const queryClient = useQueryClient();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [selected, setSelected] = useState<Selected | null>(null);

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
          <h1 className="text-2xl font-bold text-[#2F2F2F]">Leave Balances</h1>
          <p className="text-sm text-[#59554D]">
            Available / allocated days per employee. Click a balance to adjust it or see its history.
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
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={() => allocate.mutate()} disabled={allocate.isPending}>
            Allocate {year}
          </Button>
        </div>
      </div>
      {allocate.isSuccess && (
        <div className="mt-3 text-sm text-green-700">
          {allocate.data.created === 0
            ? `All active employees already have ${year} balances.`
            : `Created ${allocate.data.created} balance(s) for ${year}.`}
        </div>
      )}
      {error && <div className="mt-4 bg-red-100 border border-red-300 text-red-700 px-3 py-2 rounded">{apiErrorMessage(error)}</div>}

      <div className="mt-6 bg-white rounded-xl border border-[#E5E0D6] overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#F6F1E8] text-left text-[#3F3A31]">
            <tr>
              <th className="px-4 py-3 font-semibold">Employee</th>
              <th className="px-4 py-3 font-semibold">Start date</th>
              {TYPE_COLUMNS.map((c) => (
                <th key={c} className="px-4 py-3 font-semibold">
                  {TYPE_LABEL[c]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#919191]">Loading...</td>
              </tr>
            )}
            {data?.employees.map((e) => (
              <tr key={e.id} className="border-t border-[#F0ECE4]">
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
                        <button
                          className="text-left hover:underline cursor-pointer"
                          onClick={() => setSelected({ employee: e, balance: b })}
                        >
                          <span className="font-semibold">{b.availableDays}</span>
                          <span className="text-[#919191]"> / {b.allocatedDays}</span>
                          {(b.reservedDays > 0 || b.usedDays > 0) && (
                            <div className="text-xs text-[#919191]">
                              {b.reservedDays} pending · {b.usedDays} used
                            </div>
                          )}
                        </button>
                      ) : (
                        '-'
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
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

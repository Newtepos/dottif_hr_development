import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import CreditList from '@/components/CreditList';
import { shiftApi } from '@/api/shift';
import type { EmployeeCredits, ShiftCredit } from '@/types/shift';
import { apiErrorMessage } from '@/utils/auth';
import { formatDateTime, formatDay, formatHours } from '@/utils/format';

const CreditHistory = ({ credit, onDone }: { credit: ShiftCredit; onDone: () => void }) => {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const { data: ledger = [] } = useQuery({
    queryKey: ['credit-ledger', credit.id],
    queryFn: () => shiftApi.transactions(credit.id),
  });
  const cancel = useMutation({
    mutationFn: () => shiftApi.cancelCredit(credit.id, reason.trim()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['credit-overview'] });
      queryClient.invalidateQueries({ queryKey: ['user-credits'] });
      queryClient.invalidateQueries({ queryKey: ['credit-ledger', credit.id] });
      onDone();
    },
  });
  const canCancel = credit.status !== 'CANCELLED' && credit.reservedHours === 0;

  return (
    <div className="mt-4 border border-[#E5E0D6] rounded-lg p-4 bg-[#FBF9F5]">
      <div className="text-sm font-bold text-[#2F2F2F]">
        History: {formatHours(credit.hours)} from {formatDay(credit.workDate)}
      </div>
      <div className="mt-2 divide-y divide-[#F0ECE4] text-sm">
        {ledger.map((t) => (
          <div key={t.id} className="py-1.5 flex justify-between gap-3">
            <div>
              <div className="font-medium">
                {t.type}
                {t.leaveRequestId ? ` · leave request #${t.leaveRequestId}` : ''}
              </div>
              <div className="text-xs text-[#919191]">
                {formatDateTime(t.createdAt)}
                {t.actor ? ` · ${t.actor.firstName} ${t.actor.lastName}` : ' · system'}
                {t.note ? ` · ${t.note}` : ''}
              </div>
            </div>
            <div className={t.amount < 0 ? 'text-red-700' : t.amount > 0 ? 'text-green-700' : 'text-[#919191]'}>
              {t.amount > 0 ? '+' : ''}
              {t.amount} h
            </div>
          </div>
        ))}
      </div>
      {canCancel && (
        <div className="mt-4 grid gap-2">
          <label className="text-xs font-bold">Cancel this credit (reason required, kept in the history)</label>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className="bg-white text-sm" />
          {cancel.isError && <div className="text-sm text-red-700">{apiErrorMessage(cancel.error)}</div>}
          <div>
            <Button
              variant="destructive"
              size="sm"
              disabled={reason.trim().length < 3 || cancel.isPending}
              onClick={() => cancel.mutate()}
            >
              Cancel credit
            </Button>
          </div>
        </div>
      )}
      {credit.reservedHours > 0 && (
        <div className="mt-3 text-xs text-[#59554D]">This credit is held by a pending leave request, so it can't be cancelled now.</div>
      )}
    </div>
  );
};

const EmployeeDialog = ({ employee, onClose }: { employee: EmployeeCredits; onClose: () => void }) => {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const { data: credits = [] } = useQuery({
    queryKey: ['user-credits', employee.id],
    queryFn: () => shiftApi.creditsFor(employee.id),
  });
  const selected = credits.find((c) => c.id === selectedId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#2F2F2F]">
              {employee.firstName} {employee.lastName}
            </h2>
            <p className="text-sm text-[#59554D]">
              {employee.availableHours} h available · {employee.reservedHours} h pending · {employee.usedHours} h used
            </p>
          </div>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
        <div className="mt-4">
          <CreditList
            credits={credits}
            actions={(c) => (
              <Button variant="ghost" size="sm" onClick={() => setSelectedId(c.id === selectedId ? null : c.id)}>
                {c.id === selectedId ? 'Hide' : 'History'}
              </Button>
            )}
          />
        </div>
        {selected && <CreditHistory key={selected.id} credit={selected} onDone={() => undefined} />}
      </div>
    </div>
  );
};

const ShiftCredits = () => {
  const [selected, setSelected] = useState<EmployeeCredits | null>(null);
  const { data, isLoading, error } = useQuery({ queryKey: ['credit-overview'], queryFn: shiftApi.overview });

  return (
    <div className="p-4 md:p-8 max-w-5xl w-full mx-auto">
      <h1 className="text-2xl font-bold text-[#2F2F2F]">Shift Change Credits</h1>
      <p className="text-sm text-[#59554D]">
        Credit hours per employee ({data?.hoursPerDay ?? 8} h = 1 day of leave). Click an employee to see each credit and its
        history.
      </p>
      {error && <div className="mt-4 bg-red-100 border border-red-300 text-red-700 px-3 py-2 rounded">{apiErrorMessage(error)}</div>}

      <div className="mt-6 bg-white rounded-xl border border-[#E5E0D6] overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#F6F1E8] text-left text-[#3F3A31]">
            <tr>
              <th className="px-4 py-3 font-semibold">Employee</th>
              <th className="px-4 py-3 font-semibold">Available</th>
              <th className="px-4 py-3 font-semibold">Pending</th>
              <th className="px-4 py-3 font-semibold">Used</th>
              <th className="px-4 py-3 font-semibold">Expiring in 7 days</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#919191]">Loading...</td>
              </tr>
            )}
            {data?.employees.map((e) => (
              <tr key={e.id} className="border-t border-[#F0ECE4] hover:bg-[#FBF9F5] cursor-pointer" onClick={() => setSelected(e)}>
                <td className="px-4 py-3">
                  <div className="font-medium">
                    {e.firstName} {e.lastName}
                  </div>
                  <div className="text-xs text-[#919191]">{e.position ?? ''}</div>
                </td>
                <td className="px-4 py-3 font-semibold">{e.availableHours} h</td>
                <td className="px-4 py-3">{e.reservedHours} h</td>
                <td className="px-4 py-3">{e.usedHours} h</td>
                <td className={`px-4 py-3 ${e.expiringSoonHours > 0 ? 'text-[#B3261E] font-semibold' : ''}`}>
                  {e.expiringSoonHours} h
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <EmployeeDialog
          employee={data?.employees.find((e) => e.id === selected.id) ?? selected}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
};

export default ShiftCredits;

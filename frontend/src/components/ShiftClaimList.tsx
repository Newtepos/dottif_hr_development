import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import ConfirmDialog from '@/components/ConfirmDialog';
import StatusBadge from '@/components/StatusBadge';
import CreditBadge from '@/components/CreditBadge';
import { shiftApi } from '@/api/shift';
import type { ShiftChangeRequest } from '@/types/shift';
import type { RequestStatus } from '@/types/leave';
import { apiErrorMessage } from '@/utils/auth';
import { formatDateTime, formatDay, formatHours } from '@/utils/format';

/** The employee's Shift Change claims (extra hours worked) and what became of them. */
const ShiftClaimList = ({ status }: { status?: RequestStatus }) => {
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState<ShiftChangeRequest | null>(null);
  const { data: claims, isLoading, error } = useQuery({
    queryKey: ['my-shift-requests', status],
    queryFn: () => shiftApi.mine(status),
  });
  const cancel = useMutation({
    mutationFn: (id: number) => shiftApi.cancel(id),
    onSuccess: () => {
      setCancelling(null);
      queryClient.invalidateQueries({ queryKey: ['my-shift-requests'] });
    },
  });

  return (
    <>
      {error && <div className="mt-4 bg-red-100 border border-red-300 text-red-700 px-3 py-2 rounded">{apiErrorMessage(error)}</div>}
      <div className="mt-3 bg-white rounded-xl border border-[#E5E0D6] divide-y divide-[#F0ECE4]">
        {isLoading && <div className="px-4 py-8 text-center text-[#919191]">Loading...</div>}
        {claims?.length === 0 && <div className="px-4 py-8 text-center text-[#919191]">No Shift Change claims yet.</div>}
        {claims?.map((c) => (
          <div key={c.id} className="px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex-1 min-w-[200px]">
              <div className="font-medium text-[#2F2F2F]">
                {formatHours(c.hours)} on {formatDay(c.workDate)}
              </div>
              <div className="text-xs text-[#59554D]">
                Submitted {formatDateTime(c.createdAt)}
                {c.details ? ` · ${c.details}` : ''}
              </div>
              {c.reviewNote && <div className="text-xs text-[#B3261E] mt-0.5">Rejected: {c.reviewNote}</div>}
              {c.credit && (
                <div className="text-xs text-[#59554D] mt-1 flex items-center gap-2">
                  Credit <CreditBadge status={c.credit.status} /> valid until {formatDay(c.credit.validUntil)}
                </div>
              )}
            </div>
            <StatusBadge status={c.status} />
            {c.status === 'PENDING' && (
              <Button variant="outline" size="sm" onClick={() => setCancelling(c)}>
                Cancel
              </Button>
            )}
          </div>
        ))}
      </div>
      <ConfirmDialog
        open={!!cancelling}
        title="Cancel this claim?"
        message={cancelling ? `${formatHours(cancelling.hours)} on ${formatDay(cancelling.workDate)} will be withdrawn.` : ''}
        confirmLabel="Cancel claim"
        destructive
        busy={cancel.isPending}
        onConfirm={() => cancelling && cancel.mutate(cancelling.id)}
        onCancel={() => setCancelling(null)}
      />
    </>
  );
};

export default ShiftClaimList;

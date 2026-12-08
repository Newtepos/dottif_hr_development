import CreditBadge from '@/components/CreditBadge';
import type { ShiftCredit } from '@/types/shift';
import { formatDay, formatHours } from '@/utils/format';

/** Shift Change credits with hours left, held and used, and the last day each can be used. */
const CreditList = ({ credits, actions }: { credits: ShiftCredit[]; actions?: (c: ShiftCredit) => React.ReactNode }) => (
  <div className="bg-white rounded-xl border border-[#E5E0D6] divide-y divide-[#F0ECE4]">
    {credits.length === 0 && <div className="px-4 py-8 text-center text-[#919191]">No credits yet.</div>}
    {credits.map((c) => (
      <div key={c.id} className="px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <div className="flex-1 min-w-[200px]">
          <div className="font-medium text-[#2F2F2F]">
            {formatHours(c.hours)} from {formatDay(c.workDate)}
          </div>
          <div className="text-xs text-[#59554D]">
            {c.availableHours} h left
            {c.reservedHours > 0 && ` · ${c.reservedHours} h pending`}
            {c.usedHours > 0 && ` · ${c.usedHours} h used`}
          </div>
        </div>
        <div className={`text-xs ${c.expiringSoon ? 'text-[#B3261E] font-semibold' : 'text-[#59554D]'}`}>
          {c.status === 'EXPIRED' ? 'Expired after' : 'Valid until'} {formatDay(c.validUntil)}
        </div>
        <CreditBadge status={c.status} />
        {actions?.(c)}
      </div>
    ))}
  </div>
);

export default CreditList;

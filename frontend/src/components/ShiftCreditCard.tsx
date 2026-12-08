import type { CreditSummary } from '@/types/shift';
import { formatDay, formatHours } from '@/utils/format';

/** Available Shift Change credit hours, with the next credit about to expire. */
const ShiftCreditCard = ({ summary }: { summary: CreditSummary }) => {
  const soon = summary.expiringSoon[0];
  return (
    <div className="rounded-xl bg-white/90 border border-[#E5E0D6] px-4 py-3 shadow-sm">
      <div className="text-xs text-[#59554D]">Shift Change credits</div>
      <div className="mt-1 text-2xl font-bold text-[#174C3D]">
        {summary.availableHours}
        <span className="text-sm font-medium text-[#919191]">{summary.availableHours === 1 ? " hour" : " hours"}</span>
      </div>
      <div className="text-xs text-[#919191] mt-0.5">
        {summary.reservedHours > 0 && <span>{summary.reservedHours} h pending · </span>}
        {summary.hoursPerDay} h = 1 day
      </div>
      {soon && (
        <div className="text-xs text-[#B3261E] mt-1">
          {formatHours(soon.availableHours)} expire after {formatDay(soon.validUntil)}
        </div>
      )}
    </div>
  );
};

export default ShiftCreditCard;

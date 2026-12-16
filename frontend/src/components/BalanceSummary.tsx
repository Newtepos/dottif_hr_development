import type { Balance } from '@/types/leave';
import type { CreditSummary } from '@/types/shift';
import ShiftCreditCard from './ShiftCreditCard';
import { formatDays, leaveTypeName } from '@/utils/format';
import { formatYear, useT } from '@/i18n';

/** Available / allocated per leave type, with reserved (pending) and used. */
const BalanceSummary = ({ balances, year, credits }: { balances: Balance[]; year: number; credits?: CreditSummary }) => {
  const { t } = useT();
  return (
  <div className="grid gap-2 sm:gap-3 grid-cols-2 lg:grid-cols-4">
    {balances.map((b) => (
      <div key={b.id} className="rounded-xl bg-white/90 border border-[#E5E0D6] px-4 py-3 shadow-sm">
        <div className="text-xs text-[#59554D]">
          {leaveTypeName(b.leaveType)} · {formatYear(year)}
        </div>
        <div className="mt-1 text-2xl font-bold text-[#174C3D]">
          {b.availableDays}
          <span className="text-sm font-medium text-[#919191]"> / {formatDays(b.allocatedDays)}</span>
        </div>
        <div className="text-xs text-[#919191] mt-0.5">
          {b.reservedDays > 0 && <span>{t('balance.pending', { n: b.reservedDays })} · </span>}
          {t('balance.used', { n: b.usedDays })}
        </div>
      </div>
    ))}
    {credits && <ShiftCreditCard summary={credits} />}
  </div>
  );
};

export default BalanceSummary;

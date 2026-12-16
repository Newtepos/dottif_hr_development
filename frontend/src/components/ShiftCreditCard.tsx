import type { CreditSummary } from '@/types/shift';
import { formatDay, formatHours } from '@/utils/format';
import { useT } from '@/i18n';

/** Available Shift Change credit hours, with the next credit about to expire. */
const ShiftCreditCard = ({ summary }: { summary: CreditSummary }) => {
  const { t } = useT();
  const soon = summary.expiringSoon[0];
  return (
    <div className="rounded-xl bg-white/90 border border-[#E5E0D6] px-4 py-3 shadow-sm">
      <div className="text-xs text-[#59554D]">{t('shiftCard.title')}</div>
      <div className="mt-1 text-2xl font-bold text-[#174C3D]">
        {summary.availableHours}
        <span className="text-sm font-medium text-[#919191]">{` ${t('unit.hours', { count: summary.availableHours })}`}</span>
      </div>
      <div className="text-xs text-[#919191] mt-0.5">
        {summary.reservedHours > 0 && <span>{t('shiftCard.pendingH', { n: summary.reservedHours })} · </span>}
        {t('shiftCard.perDay', { n: summary.hoursPerDay })}
      </div>
      {soon && (
        <div className="text-xs text-[#B3261E] mt-1">
          {t('shiftCard.expire', { hours: formatHours(soon.availableHours), date: formatDay(soon.validUntil) })}
        </div>
      )}
    </div>
  );
};

export default ShiftCreditCard;

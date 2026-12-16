import type { CreditStatus } from '@/types/shift';
import { creditLabel, CREDIT_STYLE } from '@/utils/format';
import { cn } from '@/lib/utils';
import { useT } from '@/i18n';

const CreditBadge = ({ status }: { status: CreditStatus }) => {
  useT();
  return (
    <span className={cn('inline-block px-2 py-0.5 rounded-full text-xs font-medium', CREDIT_STYLE[status])}>
      {creditLabel(status)}
    </span>
  );
};

export default CreditBadge;

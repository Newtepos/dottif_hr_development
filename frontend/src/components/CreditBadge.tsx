import type { CreditStatus } from '@/types/shift';
import { CREDIT_LABEL, CREDIT_STYLE } from '@/utils/format';
import { cn } from '@/lib/utils';

const CreditBadge = ({ status }: { status: CreditStatus }) => (
  <span className={cn('inline-block px-2 py-0.5 rounded-full text-xs font-medium', CREDIT_STYLE[status])}>
    {CREDIT_LABEL[status]}
  </span>
);

export default CreditBadge;

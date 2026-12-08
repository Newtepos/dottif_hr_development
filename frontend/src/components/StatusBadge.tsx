import type { RequestStatus } from '@/types/leave';
import { STATUS_LABEL, STATUS_STYLE } from '@/utils/format';
import { cn } from '@/lib/utils';

const StatusBadge = ({ status }: { status: RequestStatus }) => (
  <span className={cn('inline-block px-2 py-0.5 rounded-full text-xs font-medium', STATUS_STYLE[status])}>
    {STATUS_LABEL[status]}
  </span>
);

export default StatusBadge;

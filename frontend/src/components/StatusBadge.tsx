import type { RequestStatus } from '@/types/leave';
import { statusLabel, STATUS_STYLE } from '@/utils/format';
import { cn } from '@/lib/utils';
import { useT } from '@/i18n';

const StatusBadge = ({ status }: { status: RequestStatus }) => {
  useT();
  return (
    <span className={cn('inline-block px-2 py-0.5 rounded-full text-xs font-medium', STATUS_STYLE[status])}>
      {statusLabel(status)}
    </span>
  );
};

export default StatusBadge;

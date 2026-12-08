import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import TabSelector from '@/components/TabSelector';
import { dashboardApi, type AuditEntry } from '@/api/dashboard';
import { apiErrorMessage } from '@/utils/auth';
import { formatDateTime } from '@/utils/format';

const ALL = '__all';
const PAGE_SIZE = 50;
const label = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());

const Pager = ({ page, total, onPage }: { page: number; total: number; onPage: (p: number) => void }) => {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <div className="flex items-center justify-between mt-3 text-sm text-[#59554D]">
      <span>{total} record(s)</span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <span>
          Page {page} of {pages}
        </span>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
};

const DateRange = ({ from, to, onChange }: { from: string; to: string; onChange: (from: string, to: string) => void }) => (
  <>
    <Input type="date" value={from} onChange={(e) => onChange(e.target.value, to)} className="w-[150px] bg-white" aria-label="From" />
    <Input type="date" value={to} onChange={(e) => onChange(from, e.target.value)} className="w-[150px] bg-white" aria-label="To" />
  </>
);

const Details = ({ entry }: { entry: AuditEntry }) => {
  if (!entry.details || typeof entry.details !== 'object') return null;
  const pairs = Object.entries(entry.details as Record<string, unknown>).filter(([, v]) => v !== null && v !== undefined);
  return (
    <div className="text-xs text-[#59554D] mt-0.5 break-words">
      {pairs.map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`).join(' · ')}
    </div>
  );
};

const Actions = () => {
  const [action, setAction] = useState(ALL);
  const [search, setSearch] = useState('');
  const [range, setRange] = useState({ from: '', to: '' });
  const [page, setPage] = useState(1);
  const { data: filters } = useQuery({ queryKey: ['audit-filters'], queryFn: dashboardApi.auditFilters });
  const params = {
    page,
    pageSize: PAGE_SIZE,
    action: action === ALL ? undefined : action,
    search: search.trim() || undefined,
    from: range.from || undefined,
    to: range.to || undefined,
  };
  const { data, error } = useQuery({
    queryKey: ['audit', params],
    queryFn: () => dashboardApi.auditLogs(params),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Select value={action} onValueChange={(v) => { setAction(v); setPage(1); }}>
          <SelectTrigger className="w-[230px] bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All actions</SelectItem>
            {filters?.actions.map((a) => (
              <SelectItem key={a} value={a}>
                {label(a)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          placeholder="Who (name/email) or record id"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="w-[230px] bg-white"
        />
        <DateRange from={range.from} to={range.to} onChange={(from, to) => { setRange({ from, to }); setPage(1); }} />
      </div>
      {error && <div className="mt-4 bg-red-100 border border-red-300 text-red-700 px-3 py-2 rounded">{apiErrorMessage(error)}</div>}
      <div className="mt-4 bg-white rounded-xl border border-[#E5E0D6] divide-y divide-[#F0ECE4]">
        {data?.items.length === 0 && <div className="px-4 py-8 text-center text-[#919191]">No records.</div>}
        {data?.items.map((e) => (
          <div key={e.id} className="px-4 py-3 grid gap-1 md:grid-cols-[170px_1fr_200px] md:gap-4">
            <div className="text-xs text-[#59554D]">{formatDateTime(e.createdAt)}</div>
            <div className="min-w-0">
              <div className="text-sm font-medium text-[#2F2F2F]">
                {label(e.action)} <span className="text-[#919191] font-normal">· {e.entityType} #{e.entityId}</span>
              </div>
              <Details entry={e} />
            </div>
            <div className="text-sm text-[#59554D] md:text-right">
              {e.actor ? `${e.actor.firstName} ${e.actor.lastName}` : 'System'}
            </div>
          </div>
        ))}
      </div>
      {data && <Pager page={page} total={data.total} onPage={setPage} />}
    </>
  );
};

const Ledger = () => {
  const [kind, setKind] = useState(ALL);
  const [type, setType] = useState(ALL);
  const [range, setRange] = useState({ from: '', to: '' });
  const [page, setPage] = useState(1);
  const params = {
    page,
    pageSize: PAGE_SIZE,
    kind: kind === ALL ? undefined : kind,
    type: type === ALL ? undefined : type,
    from: range.from || undefined,
    to: range.to || undefined,
  };
  const { data, error } = useQuery({
    queryKey: ['ledger', params],
    queryFn: () => dashboardApi.transactions(params),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Select value={kind} onValueChange={(v) => { setKind(v); setPage(1); }}>
          <SelectTrigger className="w-[190px] bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Balances and credits</SelectItem>
            <SelectItem value="leave">Leave balances (days)</SelectItem>
            <SelectItem value="credit">Shift credits (hours)</SelectItem>
          </SelectContent>
        </Select>
        <Select value={type} onValueChange={(v) => { setType(v); setPage(1); }}>
          <SelectTrigger className="w-[160px] bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All types</SelectItem>
            {['ALLOCATE', 'RESERVE', 'RELEASE', 'CONSUME', 'RESTORE', 'ISSUE', 'EXPIRE', 'ADJUST'].map((t) => (
              <SelectItem key={t} value={t}>
                {label(t)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <DateRange from={range.from} to={range.to} onChange={(from, to) => { setRange({ from, to }); setPage(1); }} />
      </div>
      {error && <div className="mt-4 bg-red-100 border border-red-300 text-red-700 px-3 py-2 rounded">{apiErrorMessage(error)}</div>}
      <div className="mt-4 bg-white rounded-xl border border-[#E5E0D6] divide-y divide-[#F0ECE4]">
        {data?.items.length === 0 && <div className="px-4 py-8 text-center text-[#919191]">No records.</div>}
        {data?.items.map((t) => (
          <div key={t.id} className="px-4 py-3 grid gap-1 md:grid-cols-[170px_1fr_110px] md:gap-4">
            <div className="text-xs text-[#59554D]">{formatDateTime(t.createdAt)}</div>
            <div className="min-w-0">
              <div className="text-sm font-medium text-[#2F2F2F]">
                {t.user.firstName} {t.user.lastName} · {label(t.type)}{' '}
                <span className="text-[#919191] font-normal">· {t.target}</span>
              </div>
              <div className="text-xs text-[#59554D]">
                {t.actor ? `by ${t.actor.firstName} ${t.actor.lastName}` : 'by system'}
                {t.leaveRequestId ? ` · leave request #${t.leaveRequestId}` : ''}
                {t.shiftChangeRequestId ? ` · claim #${t.shiftChangeRequestId}` : ''}
                {t.note ? ` · ${t.note}` : ''}
              </div>
            </div>
            <div className={`text-sm md:text-right ${t.amount < 0 ? 'text-red-700' : t.amount > 0 ? 'text-green-700' : 'text-[#919191]'}`}>
              {t.amount > 0 ? '+' : ''}
              {t.amount} {t.unit === 'hours' ? 'h' : t.amount === 1 || t.amount === -1 ? 'day' : 'days'}
            </div>
          </div>
        ))}
      </div>
      {data && <Pager page={page} total={data.total} onPage={setPage} />}
    </>
  );
};

type Tab = 'Actions' | 'Balance & credit history';

const AuditLog = () => {
  const [tab, setTab] = useState<Tab>('Actions');
  return (
    <div className="p-4 md:p-8 max-w-6xl w-full mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#2F2F2F]">Audit Log</h1>
          <p className="text-sm text-[#59554D]">Who did what and when, and every change to leave balances and Shift Change credits.</p>
        </div>
        <TabSelector tab={tab} tabMenu={['Actions', 'Balance & credit history']} setActiveTab={setTab} />
      </div>
      {tab === 'Actions' ? <Actions /> : <Ledger />}
    </div>
  );
};

export default AuditLog;

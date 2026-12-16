import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import TabSelector from '@/components/TabSelector';
import { dashboardApi, type AuditEntry } from '@/api/dashboard';
import { apiErrorMessage } from '@/utils/auth';
import { formatDateTime } from '@/utils/format';
import { t, tOr, useT } from '@/i18n';

const ALL = '__all';
const PAGE_SIZE = 50;
const label = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());
/** Audit action or ledger type in the chosen language; unknown codes fall back to 'Some code'. */
const actionLabel = (a: string) => tOr(`action.${a}`, label(a));
const typeLabel = (type: string) => tOr(`txType.${type}`, label(type));

const Pager = ({ page, total, onPage }: { page: number; total: number; onPage: (p: number) => void }) => {
  useT();
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <div className="flex items-center justify-between mt-3 text-sm text-[#59554D]">
      <span>{t('audit.records', { n: total, count: total })}</span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {t('audit.prev')}
        </Button>
        <span>{t('audit.page', { page, pages })}</span>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          {t('audit.next')}
        </Button>
      </div>
    </div>
  );
};

const DateRange = ({ from, to, onChange }: { from: string; to: string; onChange: (from: string, to: string) => void }) => (
  <>
    <Input type="date" value={from} onChange={(e) => onChange(e.target.value, to)} className="w-[150px] bg-white" aria-label={t('audit.from')} />
    <Input type="date" value={to} onChange={(e) => onChange(from, e.target.value)} className="w-[150px] bg-white" aria-label={t('audit.to')} />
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
  useT();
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
            <SelectItem value={ALL}>{t('audit.allActions')}</SelectItem>
            {filters?.actions.map((a) => (
              <SelectItem key={a} value={a}>
                {actionLabel(a)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          placeholder={t('audit.searchPlaceholder')}
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="w-[230px] bg-white"
        />
        <DateRange from={range.from} to={range.to} onChange={(from, to) => { setRange({ from, to }); setPage(1); }} />
      </div>
      {error && <div className="mt-4 bg-red-100 border border-red-300 text-red-700 px-3 py-2 rounded">{apiErrorMessage(error)}</div>}
      <div className="mt-4 bg-white rounded-xl border border-[#E5E0D6] divide-y divide-[#F0ECE4]">
        {data?.items.length === 0 && <div className="px-4 py-8 text-center text-[#919191]">{t('common.noRecords')}</div>}
        {data?.items.map((e) => (
          <div key={e.id} className="px-4 py-3 grid gap-1 md:grid-cols-[170px_1fr_200px] md:gap-4">
            <div className="text-xs text-[#59554D]">{formatDateTime(e.createdAt)}</div>
            <div className="min-w-0">
              <div className="text-sm font-medium text-[#2F2F2F]">
                {actionLabel(e.action)} <span className="text-[#919191] font-normal">· {e.entityType} #{e.entityId}</span>
              </div>
              <Details entry={e} />
            </div>
            <div className="text-sm text-[#59554D] md:text-right">
              {e.actor ? `${e.actor.firstName} ${e.actor.lastName}` : t('common.system')}
            </div>
          </div>
        ))}
      </div>
      {data && <Pager page={page} total={data.total} onPage={setPage} />}
    </>
  );
};

const Ledger = () => {
  useT();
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
            <SelectItem value={ALL}>{t('audit.allKinds')}</SelectItem>
            <SelectItem value="leave">{t('audit.kindLeave')}</SelectItem>
            <SelectItem value="credit">{t('audit.kindCredit')}</SelectItem>
          </SelectContent>
        </Select>
        <Select value={type} onValueChange={(v) => { setType(v); setPage(1); }}>
          <SelectTrigger className="w-[160px] bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t('audit.allTypes')}</SelectItem>
            {['ALLOCATE', 'RESERVE', 'RELEASE', 'CONSUME', 'RESTORE', 'ISSUE', 'EXPIRE', 'ADJUST'].map((type) => (
              <SelectItem key={type} value={type}>
                {typeLabel(type)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <DateRange from={range.from} to={range.to} onChange={(from, to) => { setRange({ from, to }); setPage(1); }} />
      </div>
      {error && <div className="mt-4 bg-red-100 border border-red-300 text-red-700 px-3 py-2 rounded">{apiErrorMessage(error)}</div>}
      <div className="mt-4 bg-white rounded-xl border border-[#E5E0D6] divide-y divide-[#F0ECE4]">
        {data?.items.length === 0 && <div className="px-4 py-8 text-center text-[#919191]">{t('common.noRecords')}</div>}
        {data?.items.map((tx) => (
          <div key={tx.id} className="px-4 py-3 grid gap-1 md:grid-cols-[170px_1fr_110px] md:gap-4">
            <div className="text-xs text-[#59554D]">{formatDateTime(tx.createdAt)}</div>
            <div className="min-w-0">
              <div className="text-sm font-medium text-[#2F2F2F]">
                {tx.user.firstName} {tx.user.lastName} · {typeLabel(tx.type)}{' '}
                <span className="text-[#919191] font-normal">· {tx.target}</span>
              </div>
              <div className="text-xs text-[#59554D]">
                {tx.actor ? t('common.by', { name: `${tx.actor.firstName} ${tx.actor.lastName}` }) : t('common.bySystem')}
                {tx.leaveRequestId ? ` · ${t('ledger.leaveRequest', { id: tx.leaveRequestId })}` : ''}
                {tx.shiftChangeRequestId ? ` · ${t('ledger.claim', { id: tx.shiftChangeRequestId })}` : ''}
                {tx.note ? ` · ${tx.note}` : ''}
              </div>
            </div>
            <div className={`text-sm md:text-right ${tx.amount < 0 ? 'text-red-700' : tx.amount > 0 ? 'text-green-700' : 'text-[#919191]'}`}>
              {tx.amount > 0 ? '+' : ''}
              {tx.amount} {tx.unit === 'hours' ? t('unit.hShort') : t('unit.days', { count: Math.abs(tx.amount) })}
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
  useT();
  const [tab, setTab] = useState<Tab>('Actions');
  return (
    <div className="p-4 md:p-8 max-w-6xl w-full mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#2F2F2F]">{t('audit.title')}</h1>
          <p className="text-sm text-[#59554D]">{t('audit.intro')}</p>
        </div>
        <TabSelector
          tab={tab}
          tabMenu={['Actions', 'Balance & credit history']}
          setActiveTab={setTab}
          labelOf={(k) => t(k === 'Actions' ? 'audit.tabActions' : 'audit.tabLedger')}
        />
      </div>
      {tab === 'Actions' ? <Actions /> : <Ledger />}
    </div>
  );
};

export default AuditLog;

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import ConfirmDialog from '@/components/ConfirmDialog';
import { leaveApi } from '@/api/leave';
import type { Holiday } from '@/types/leave';
import { apiErrorMessage } from '@/utils/auth';
import { formatDay, formatWeekday } from '@/utils/format';
import { formatYear, useT } from '@/i18n';

const Holidays = () => {
  const { t } = useT();
  const queryClient = useQueryClient();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [date, setDate] = useState('');
  const [name, setName] = useState('');
  const [deleting, setDeleting] = useState<Holiday | null>(null);

  const { data: holidays = [], isLoading } = useQuery({
    queryKey: ['holidays', year],
    queryFn: () => leaveApi.holidays(year),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['holidays'] });

  const add = useMutation({
    mutationFn: () => leaveApi.addHoliday(date, name.trim()),
    onSuccess: () => {
      setDate('');
      setName('');
      refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => leaveApi.deleteHoliday(id),
    onSuccess: () => {
      setDeleting(null);
      refresh();
    },
  });

  return (
    <div className="p-4 md:p-8 max-w-3xl w-full mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#2F2F2F]">{t('hol.title')}</h1>
          <p className="text-sm text-[#59554D]">{t('hol.intro')}</p>
        </div>
        <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
          <SelectTrigger className="w-[110px] bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[thisYear - 1, thisYear, thisYear + 1].map((y) => (
              <SelectItem key={y} value={String(y)}>
                {formatYear(y)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <form
        className="mt-6 bg-white rounded-xl border border-[#E5E0D6] p-4 flex flex-wrap gap-3 items-end"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate();
        }}
      >
        <div className="grid gap-1.5">
          <label className="text-xs font-bold">{t('common.date')}</label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-[170px]" />
        </div>
        <div className="grid gap-1.5 flex-1 min-w-[200px]">
          <label className="text-xs font-bold">{t('common.name')}</label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('hol.namePlaceholder')} maxLength={100} />
        </div>
        <Button type="submit" disabled={!date || !name.trim() || add.isPending} className="bg-[#3F3A31]">
          {t('hol.add')}
        </Button>
        {add.isError && <div className="w-full text-sm text-red-700">{apiErrorMessage(add.error)}</div>}
      </form>

      <div className="mt-4 bg-white rounded-xl border border-[#E5E0D6] divide-y divide-[#F0ECE4]">
        {isLoading && <div className="px-4 py-6 text-center text-[#919191]">{t('common.loading')}</div>}
        {!isLoading && holidays.length === 0 && (
          <div className="px-4 py-6 text-center text-[#919191]">{t('hol.none', { year: formatYear(year) })}</div>
        )}
        {holidays.map((h) => (
          <div key={h.id} className="px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <div className="font-medium text-[#2F2F2F]">{h.name}</div>
              <div className="text-xs text-[#919191]">
                {formatDay(h.date)} · {formatWeekday(h.date)}
              </div>
            </div>
            <button
              className="p-2 text-[#919191] hover:text-red-700 cursor-pointer"
              onClick={() => setDeleting(h)}
              aria-label={t('hol.deleteAria', { name: h.name })}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={!!deleting}
        title={t('hol.deleteTitle')}
        message={deleting ? t('hol.deleteMsg', { name: deleting.name, date: formatDay(deleting.date) }) : ''}
        confirmLabel={t('common.delete')}
        destructive
        busy={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
};

export default Holidays;

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useStore } from '@/store';
import { roleLabel } from '@/types/auth';
import { useT } from '@/i18n';
import axiosInstance from '@/utils/axios';
import { apiErrorMessage } from '@/utils/auth';
import { formatDay } from '@/utils/format';

/** The signed-in user's own details and password change. */
const Account = () => {
  const { user } = useStore();
  const { t } = useT();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const change = useMutation({
    mutationFn: () => axiosInstance.post('/auth/change-password', { currentPassword: current, newPassword: next }),
    onSuccess: () => {
      setCurrent('');
      setNext('');
      setConfirm('');
    },
  });
  if (!user) return null;

  const mismatch = confirm !== '' && next !== confirm;
  const canSave = current !== '' && next.length >= 8 && next === confirm && !change.isPending;

  return (
    <div className="p-4 md:p-8 max-w-xl w-full mx-auto">
      <h1 className="text-2xl font-bold text-[#2F2F2F]">{t('acc.title')}</h1>
      <div className="mt-4 bg-white rounded-xl border border-[#E5E0D6] p-5 grid gap-2 text-sm">
        <div>
          <span className="text-[#919191]">{t('acc.name')} </span>
          {user.firstName} {user.lastName}
        </div>
        <div>
          <span className="text-[#919191]">{t('acc.email')} </span>
          {user.email}
        </div>
        <div>
          <span className="text-[#919191]">{t('acc.role')} </span>
          {roleLabel(user.role)}
          {user.position ? ` · ${user.position}` : ''}
        </div>
        {user.supervisor && (
          <div>
            <span className="text-[#919191]">{t('acc.supervisor')} </span>
            {user.supervisor.firstName} {user.supervisor.lastName}
          </div>
        )}
        {user.startDate && (
          <div>
            <span className="text-[#919191]">{t('acc.startDate')} </span>
            {formatDay(user.startDate.slice(0, 10))}
          </div>
        )}
        <div className="text-xs text-[#919191] pt-1">{t('acc.askAdmin')}</div>
      </div>

      <form
        className="mt-6 bg-white rounded-xl border border-[#E5E0D6] p-5 grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSave) change.mutate();
        }}
      >
        <h2 className="font-semibold text-[#2F2F2F]">{t('acc.changePassword')}</h2>
        <div className="grid gap-1.5">
          <Label htmlFor="current-password">{t('acc.current')}</Label>
          <Input id="current-password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="new-password">{t('acc.new')}</Label>
          <Input id="new-password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="confirm-password">{t('acc.repeat')}</Label>
          <Input id="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        {mismatch && <div className="text-sm text-red-700">{t('acc.mismatch')}</div>}
        {change.isError && <div className="text-sm text-red-700">{apiErrorMessage(change.error)}</div>}
        {change.isSuccess && <div className="text-sm text-green-700">{t('acc.changed')}</div>}
        <div>
          <Button type="submit" disabled={!canSave} className="bg-[#174C3D] hover:bg-[#0f3a2e]">
            {change.isPending ? t('common.saving') : t('acc.changePassword')}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default Account;

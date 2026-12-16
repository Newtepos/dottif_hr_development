import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { shiftApi } from '@/api/shift';
import { apiErrorMessage } from '@/utils/auth';
import { formatDay, formatHours, toIsoDay } from '@/utils/format';
import { useT } from '@/i18n';

/** Claim extra hours worked; the supervisor's approval turns them into a Shift Change credit. */
const ShiftClaimForm = () => {
  const { t } = useT();
  const queryClient = useQueryClient();
  const today = toIsoDay(new Date());
  const [workDate, setWorkDate] = useState('');
  const [hours, setHours] = useState('');
  const [details, setDetails] = useState('');
  const [success, setSuccess] = useState('');

  const n = Number(hours);
  const hoursValid = hours !== '' && n >= 0.5 && n <= 24 && Number.isInteger(n * 2);
  const canSubmit = !!workDate && workDate <= today && hoursValid;

  const submit = useMutation({
    mutationFn: () => shiftApi.claim({ workDate, hours: n, details: details.trim() || undefined }),
    onSuccess: (r) => {
      setSuccess(t('shift.sent', { what: t('shift.hoursOn', { hours: formatHours(r.hours), date: formatDay(r.workDate) }) }));
      setWorkDate('');
      setHours('');
      setDetails('');
      queryClient.invalidateQueries({ queryKey: ['my-shift-requests'] });
    },
  });

  return (
    <form
      id="shift-form"
      className="mt-6 flex flex-col gap-3 flex-1 justify-between"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) submit.mutate();
      }}
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-[#59554D]">
          {t('shift.intro')}
        </p>
        <div className="flex flex-row gap-2 justify-between items-center">
          <label htmlFor="work-date" className="text-sm font-bold">
            {t('shift.workDate')}
          </label>
          <Input
            id="work-date"
            type="date"
            max={today}
            value={workDate}
            onChange={(e) => {
              setWorkDate(e.target.value);
              setSuccess('');
            }}
            className="w-[60%] max-w-[220px] shrink-0 bg-white"
          />
        </div>
        <div className="flex flex-row gap-2 justify-between items-center">
          <label htmlFor="extra-hours" className="text-sm font-bold">
            {t('shift.extraHours')}
          </label>
          <Input
            id="extra-hours"
            type="number"
            min={0.5}
            max={24}
            step={0.5}
            placeholder={t('shift.hoursPlaceholder')}
            value={hours}
            onChange={(e) => {
              setHours(e.target.value);
              setSuccess('');
            }}
            className="w-[60%] max-w-[220px] shrink-0 bg-white"
          />
        </div>
        {hours !== '' && !hoursValid && (
          <div className="text-xs text-[#B3261E]">{t('shift.hoursRule')}</div>
        )}
        <div className="flex flex-row gap-2 justify-between items-start">
          <label htmlFor="shift-details" className="text-sm font-bold pt-1">
            {t('common.details')}
          </label>
          <Textarea
            id="shift-details"
            placeholder={t('shift.detailsPlaceholder')}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={3}
            maxLength={1000}
            className="bg-white w-[60%] max-w-[220px] shrink-0 h-[88px]"
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 pt-5">
        {submit.isError && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-[8px] px-3 py-2 text-sm">
            {apiErrorMessage(submit.error)}
          </div>
        )}
        {success && (
          <div className="bg-green-50 border border-green-200 text-green-800 rounded-[8px] px-3 py-2 text-sm">
            {success}{' '}
            <Link to="/my-requests?tab=shift" className="underline font-semibold">
              {t('shift.viewClaims')}
            </Link>
          </div>
        )}
        <button
          type="submit"
          disabled={!canSubmit || submit.isPending}
          className="w-full h-[40px] bg-[#174C3D] text-white rounded-[8px] cursor-pointer disabled:bg-[#EAEAEA] disabled:text-[#999999] disabled:cursor-not-allowed"
        >
          {submit.isPending ? t('common.sending') : t('shift.submitClaim')}
        </button>
      </div>
    </form>
  );
};

export default ShiftClaimForm;

import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DateRange } from 'react-day-picker';
import TabSelector from './TabSelector';
import ShiftClaimForm from './ShiftClaimForm';
import { shiftApi } from '@/api/shift';
import SelectCalendar from '@/components/ui/select-calendar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { leaveApi, type LeaveRequestFields } from '@/api/leave';
import type { DayPortion } from '@/types/leave';
import { apiErrorMessage } from '@/utils/auth';
import { formatDay, formatDays, formatHours, formatLeaveAmount, leaveTypeName, toIsoDay } from '@/utils/format';
import { formatYear, useT } from '@/i18n';

type TabMenu = 'Leave' | 'Shift Change';
const tabMenu: TabMenu[] = ['Leave', 'Shift Change'];
const TAB_LABEL = { Leave: 'req.tabLeave', 'Shift Change': 'req.tabShift' } as const;

const PortionChoice = ({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: DayPortion;
  options: { value: DayPortion; label: string }[];
  onChange: (v: DayPortion) => void;
}) => (
  <div className="flex flex-row gap-2 justify-between items-start">
    <span className="text-sm font-bold pt-1">{label}</span>
    <RadioGroup value={value} onValueChange={(v) => onChange(v as DayPortion)} className="flex flex-col gap-1.5 w-[60%] max-w-[220px] shrink-0">
      {options.map((o) => (
        <div key={o.value} className="flex items-center gap-2">
          <RadioGroupItem value={o.value} id={`${label}-${o.value}`} className="cursor-pointer" />
          <Label htmlFor={`${label}-${o.value}`} className="text-sm cursor-pointer font-normal">
            {o.label}
          </Label>
        </div>
      ))}
    </RadioGroup>
  </div>
);

const RequestForm = () => {
  const { t } = useT();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabMenu>('Leave');
  const [leaveTypeId, setLeaveTypeId] = useState<string>('');
  const [range, setRange] = useState<DateRange | undefined>();
  const [startPortion, setStartPortion] = useState<DayPortion>('FULL_DAY');
  const [endPortion, setEndPortion] = useState<DayPortion>('FULL_DAY');
  const [hours, setHours] = useState('');
  const [reason, setReason] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [success, setSuccess] = useState('');
  const [creditIds, setCreditIds] = useState<number[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  const { data: leaveTypes = [] } = useQuery({ queryKey: ['leave-types'], queryFn: leaveApi.types });
  const selectableTypes = leaveTypes;
  const type = selectableTypes.find((t) => String(t.id) === leaveTypeId);
  const isShift = type?.category === 'SHIFT_CHANGE';
  const { data: credits } = useQuery({ queryKey: ['my-credits'], queryFn: shiftApi.myCredits, enabled: isShift });
  const usableCredits = (credits?.credits ?? [])
    .filter((c) => c.availableHours > 0)
    .sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));

  const year = range?.from?.getFullYear() ?? new Date().getFullYear();
  const { data: holidays = [] } = useQuery({ queryKey: ['holidays', year], queryFn: () => leaveApi.holidays(year) });
  const holidayDates = useMemo(() => holidays.map((h) => new Date(`${h.date}T00:00:00`)), [holidays]);

  const startDate = range?.from ? toIsoDay(range.from) : '';
  const endDate = range?.to ? toIsoDay(range.to) : startDate;
  const singleDay = !!startDate && startDate === endDate;

  // Day type "Hours" is for single-day Shift Change Leave only; anywhere else it falls back to a full day.
  const hoursPerDay = credits?.hoursPerDay ?? 8;
  const hourly = isShift && singleDay && startPortion === 'HOURS';
  const portion: DayPortion = startPortion === 'HOURS' && !hourly ? 'FULL_DAY' : startPortion;
  const hoursValue = Number(hours);
  const hoursValid = hours !== '' && hoursValue > 0 && Number.isInteger(hoursValue * 2) && hoursValue < hoursPerDay;

  const fields: LeaveRequestFields | null =
    type && startDate && (!hourly || hoursValid)
      ? {
          leaveTypeId: type.id,
          startDate,
          endDate,
          startPortion: portion,
          endPortion: singleDay ? portion : endPortion,
          hours: hourly ? hoursValue : undefined,
          reason: reason.trim() || undefined,
          creditIds: isShift && creditIds.length ? creditIds.join(',') : undefined,
        }
      : null;

  // Live day count and balance check from the API (the same rules it uses on submit).
  const preview = useQuery({
    queryKey: ['leave-preview', fields && { ...fields, reason: undefined }],
    queryFn: () => leaveApi.preview(fields!),
    enabled: !!fields,
    retry: false,
  });

  const submit = useMutation({
    mutationFn: () => leaveApi.create(fields!, file),
    onSuccess: (req) => {
      setSuccess(t('req.sent', { type: leaveTypeName(req.leaveType), amount: formatLeaveAmount(req) }));
      setRange(undefined);
      setReason('');
      setFile(null);
      setStartPortion('FULL_DAY');
      setEndPortion('FULL_DAY');
      setHours('');
      setCreditIds([]);
      if (fileInput.current) fileInput.current.value = '';
      queryClient.invalidateQueries({ queryKey: ['my-balances'] });
      queryClient.invalidateQueries({ queryKey: ['my-requests'] });
      queryClient.invalidateQueries({ queryKey: ['my-credits'] });
    },
  });

  const enough = preview.data ? (preview.data.credits ? preview.data.credits.enough : preview.data.years.every((y) => y.enough)) : false;
  const needsReason = !!type?.requiresReason && !reason.trim();
  const needsFile = !!preview.data?.attachmentRequired && !file;
  const canSubmit = !!fields && preview.isSuccess && enough && !needsReason && !needsFile && !submit.isPending;

  const changePortion = (v: DayPortion) => {
    setStartPortion(v);
    setSuccess('');
  };

  return (
    <div className="request-form w-full max-w-[420px] min-h-[520px] px-5 sm:px-6 py-4 rounded-[12px] shadow-md flex flex-col justify-between">
      <div className="top-wrapper">
        <div className="request-form-title text-[#357a67] text-[22px] font-bold">{t('req.title')}</div>
        <div className="mt-2">
          <TabSelector tab={activeTab} tabMenu={tabMenu} setActiveTab={setActiveTab} labelOf={(tab) => t(TAB_LABEL[tab])} />
        </div>

        {activeTab === 'Shift Change' ? null : (
          <form
            id="leave-form"
            className="mt-6 flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (canSubmit) submit.mutate();
            }}
          >
            <div className="flex flex-row gap-2 justify-between items-center">
              <span className="text-sm font-bold">{t('req.leaveType')}</span>
              <div className="w-[60%] max-w-[220px] shrink-0">
                <Select
                  value={leaveTypeId}
                  onValueChange={(v) => {
                    setLeaveTypeId(v);
                    setCreditIds([]);
                    setSuccess('');
                  }}
                >
                  <SelectTrigger className="text-sm w-full bg-white">
                    <SelectValue placeholder={t('req.selectType')} />
                  </SelectTrigger>
                  <SelectContent>
                    {selectableTypes.map((lt) => (
                      <SelectItem key={lt.id} value={String(lt.id)} className="text-sm">
                        {leaveTypeName(lt)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex flex-row gap-2 justify-between items-center">
              <span className="text-sm font-bold">{t('req.leaveDate')}</span>
              <div className="w-[60%] max-w-[220px] shrink-0">
                <SelectCalendar
                  value={range}
                  onChange={(r) => {
                    setRange(r);
                    setSuccess('');
                  }}
                  disabled={[{ dayOfWeek: [0, 6] }, ...holidayDates]}
                />
              </div>
            </div>

            {startDate &&
              (singleDay ? (
                <>
                  <PortionChoice
                    label={t('req.dayType')}
                    value={portion}
                    onChange={changePortion}
                    options={[
                      { value: 'FULL_DAY', label: t('req.fullDay') },
                      { value: 'MORNING', label: t('req.morningHalf') },
                      { value: 'AFTERNOON', label: t('req.afternoonHalf') },
                      ...(isShift ? [{ value: 'HOURS' as DayPortion, label: t('req.hoursOption') }] : []),
                    ]}
                  />
                  {hourly && (
                    <div className="flex flex-row gap-2 justify-between items-start">
                      <span className="text-sm font-bold pt-2">{t('req.hoursLabel')}</span>
                      <div className="w-[60%] max-w-[220px] shrink-0">
                        <Input
                          type="number"
                          inputMode="decimal"
                          min={0.5}
                          max={hoursPerDay - 0.5}
                          step={0.5}
                          placeholder={t('req.hoursPlaceholder')}
                          value={hours}
                          onChange={(e) => {
                            setHours(e.target.value);
                            setSuccess('');
                          }}
                          className="bg-white"
                        />
                        <div className={`text-xs mt-1 ${hours !== '' && !hoursValid ? 'text-[#B3261E]' : 'text-[#919191]'}`}>
                          {t('req.hoursRule', { max: hoursPerDay - 0.5 })}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <PortionChoice
                    label={t('req.firstDay')}
                    value={portion === 'MORNING' ? 'FULL_DAY' : portion}
                    onChange={changePortion}
                    options={[
                      { value: 'FULL_DAY', label: t('req.fullDay') },
                      { value: 'AFTERNOON', label: t('req.afternoonOnly') },
                    ]}
                  />
                  <PortionChoice
                    label={t('req.lastDay')}
                    value={endPortion === 'AFTERNOON' ? 'FULL_DAY' : endPortion}
                    onChange={setEndPortion}
                    options={[
                      { value: 'FULL_DAY', label: t('req.fullDay') },
                      { value: 'MORNING', label: t('req.morningOnly') },
                    ]}
                  />
                </>
              ))}

            {isShift && (
              <div className="flex flex-row gap-2 justify-between items-start">
                <span className="text-sm font-bold pt-1">{t('common.credits')}</span>
                <div className="w-[60%] max-w-[220px] shrink-0 text-sm">
                  {usableCredits.length === 0 ? (
                    <div className="text-[#B3261E] pt-1">{t('req.noCredits')}</div>
                  ) : (
                    <>
                      <div className="text-xs text-[#919191] pb-1">
                        {t('req.creditsHint', { n: credits?.hoursPerDay ?? hoursPerDay })}
                      </div>
                      {usableCredits.map((c) => (
                        <label key={c.id} className="flex items-start gap-2 py-0.5 cursor-pointer">
                          <input
                            type="checkbox"
                            className="mt-0.5"
                            checked={creditIds.includes(c.id)}
                            onChange={(e) =>
                              setCreditIds((ids) => (e.target.checked ? [...ids, c.id] : ids.filter((i) => i !== c.id)))
                            }
                          />
                          <span>
                            {formatHours(c.availableHours)}
                            <span className={c.expiringSoon ? 'text-[#B3261E]' : 'text-[#919191]'}>
                              {' '}
                              · {t('req.until', { date: formatDay(c.validUntil) })}
                            </span>
                          </span>
                        </label>
                      ))}
                    </>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-row gap-2 justify-between items-start">
              <span className="text-sm font-bold pt-1">
                {t('common.reason')}{type?.requiresReason ? ' *' : ''}
              </span>
              <Textarea
                placeholder={type?.requiresReason ? t('common.required') : t('common.optional')}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                maxLength={1000}
                className="bg-white w-[60%] max-w-[220px] shrink-0 h-[88px]"
              />
            </div>

            {type?.allowsAttachment && (
              <div className="flex flex-row gap-2 justify-between items-start">
                <span className="text-sm font-bold pt-1">
                  {t('common.attachment')}{preview.data?.attachmentRequired ? ' *' : ''}
                </span>
                <div className="w-[60%] max-w-[220px] shrink-0">
                  <input
                    ref={fileInput}
                    type="file"
                    accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="text-sm w-full file:mr-2 file:rounded file:border-0 file:bg-[#EAEAEA] file:px-2 file:py-1 file:text-sm"
                  />
                  <div className="text-xs text-[#919191] mt-1">
                    {t('req.fileHint')}
                    {type.attachmentRequiredOver !== null &&
                      ` · ${t('req.requiredAbove', { days: formatDays(type.attachmentRequiredOver) })}`}
                  </div>
                </div>
              </div>
            )}
          </form>
        )}
      </div>

      {activeTab === 'Shift Change' && <ShiftClaimForm />}

      {activeTab === 'Leave' && (
        <div className="bottom-wrapper flex flex-col gap-3 pt-5">
          {preview.isError && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-[8px] px-3 py-2 text-sm">
              {apiErrorMessage(preview.error)}
            </div>
          )}
          {preview.data && (
            <div className="bg-black text-white rounded-[8px] py-2 px-4 text-sm">
              <div className="flex justify-between">
                <span>{t('req.leave')}</span>
                <span className={`font-bold ${enough ? 'text-[#39F3BE]' : 'text-[#FF6B6B]'}`}>
                  {formatLeaveAmount(preview.data)}
                </span>
              </div>
              {preview.data.credits && (
                <>
                  <div className="flex justify-between pt-1">
                    <span>{t('req.creditsNeeded')}</span>
                    <span className="font-bold">{formatHours(preview.data.credits.hoursNeeded)}</span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span>{creditIds.length ? t('req.availableTicked') : t('req.available')}</span>
                    <span className={`font-bold ${enough ? 'text-[#39F3BE]' : 'text-[#FF6B6B]'}`}>
                      {formatHours(preview.data.credits.availableHours)}
                    </span>
                  </div>
                </>
              )}
              {preview.data.years.map((y) => (
                <div key={y.year} className="flex justify-between pt-1">
                  <span>{preview.data.years.length > 1 ? t('req.availableYear', { year: formatYear(y.year) }) : t('req.available')}</span>
                  <span className={`font-bold ${y.enough ? 'text-[#39F3BE]' : 'text-[#FF6B6B]'}`}>
                    {formatDays(y.available)}
                    {preview.data.years.length > 1 ? ` ${t('req.uses', { n: y.days })}` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
          {(needsReason || needsFile) && preview.data && (
            <div className="text-sm text-[#B3261E]">
              {needsReason ? `${t('req.needReason')} ` : ''}
              {needsFile ? t('req.needFile') : ''}
            </div>
          )}
          {submit.isError && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-[8px] px-3 py-2 text-sm">
              {apiErrorMessage(submit.error)}
            </div>
          )}
          {success && (
            <div className="bg-green-50 border border-green-200 text-green-800 rounded-[8px] px-3 py-2 text-sm">
              {success}{' '}
              <Link to="/my-requests" className="underline font-semibold">
                {t('req.viewRequests')}
              </Link>
            </div>
          )}
          <button
            type="submit"
            form="leave-form"
            disabled={!canSubmit}
            className="w-full h-[40px] bg-[#174C3D] text-white rounded-[8px] cursor-pointer disabled:bg-[#EAEAEA] disabled:text-[#999999] disabled:cursor-not-allowed"
          >
            {submit.isPending ? t('common.sending') : t('common.submit')}
          </button>
        </div>
      )}
    </div>
  );
};

export default RequestForm;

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
import { formatDay, formatDays, formatHours, formatLeaveAmount, toIsoDay } from '@/utils/format';

type TabMenu = 'Leave' | 'Shift Change';
const tabMenu: TabMenu[] = ['Leave', 'Shift Change'];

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
    <span className="text-xs font-bold pt-1">{label}</span>
    <RadioGroup value={value} onValueChange={(v) => onChange(v as DayPortion)} className="flex flex-col gap-1.5 w-[170px]">
      {options.map((o) => (
        <div key={o.value} className="flex items-center gap-2">
          <RadioGroupItem value={o.value} id={`${label}-${o.value}`} className="cursor-pointer" />
          <Label htmlFor={`${label}-${o.value}`} className="text-xs cursor-pointer font-normal">
            {o.label}
          </Label>
        </div>
      ))}
    </RadioGroup>
  </div>
);

const RequestForm = () => {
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
      setSuccess(`${req.leaveType.name} request for ${formatLeaveAmount(req)} sent to your supervisor.`);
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
    <div className="request-form w-full max-w-[360px] min-h-[520px] px-6 py-4 rounded-[12px] shadow-md flex flex-col justify-between">
      <div className="top-wrapper">
        <div className="request-form-title text-[#357a67] text-[22px] font-bold">Request Form</div>
        <div className="mt-2">
          <TabSelector tab={activeTab} tabMenu={tabMenu} setActiveTab={setActiveTab} />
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
              <span className="text-xs font-bold">Leave Type</span>
              <div className="w-[170px]">
                <Select
                  value={leaveTypeId}
                  onValueChange={(v) => {
                    setLeaveTypeId(v);
                    setCreditIds([]);
                    setSuccess('');
                  }}
                >
                  <SelectTrigger className="text-xs w-full bg-white">
                    <SelectValue placeholder="Select leave type" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectableTypes.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)} className="text-xs">
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex flex-row gap-2 justify-between items-center">
              <span className="text-xs font-bold">Leave Date</span>
              <div className="w-[170px]">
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
                    label="Day Type"
                    value={portion}
                    onChange={changePortion}
                    options={[
                      { value: 'FULL_DAY', label: 'Full day' },
                      { value: 'MORNING', label: 'Morning (half day)' },
                      { value: 'AFTERNOON', label: 'Afternoon (half day)' },
                      ...(isShift ? [{ value: 'HOURS' as DayPortion, label: 'Hours' }] : []),
                    ]}
                  />
                  {hourly && (
                    <div className="flex flex-row gap-2 justify-between items-start">
                      <span className="text-xs font-bold pt-2">Hours</span>
                      <div className="w-[170px]">
                        <Input
                          type="number"
                          inputMode="decimal"
                          min={0.5}
                          max={hoursPerDay - 0.5}
                          step={0.5}
                          placeholder="e.g. 2"
                          value={hours}
                          onChange={(e) => {
                            setHours(e.target.value);
                            setSuccess('');
                          }}
                          className="!text-xs bg-white"
                        />
                        <div className={`text-[10px] mt-1 ${hours !== '' && !hoursValid ? 'text-[#B3261E]' : 'text-[#919191]'}`}>
                          0.5 to {hoursPerDay - 0.5} hours, in steps of 0.5
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <PortionChoice
                    label="First Day"
                    value={portion === 'MORNING' ? 'FULL_DAY' : portion}
                    onChange={changePortion}
                    options={[
                      { value: 'FULL_DAY', label: 'Full day' },
                      { value: 'AFTERNOON', label: 'Afternoon only' },
                    ]}
                  />
                  <PortionChoice
                    label="Last Day"
                    value={endPortion === 'AFTERNOON' ? 'FULL_DAY' : endPortion}
                    onChange={setEndPortion}
                    options={[
                      { value: 'FULL_DAY', label: 'Full day' },
                      { value: 'MORNING', label: 'Morning only' },
                    ]}
                  />
                </>
              ))}

            {isShift && (
              <div className="flex flex-row gap-2 justify-between items-start">
                <span className="text-xs font-bold pt-1">Credits</span>
                <div className="w-[170px] text-xs">
                  {usableCredits.length === 0 ? (
                    <div className="text-[#B3261E] pt-1">No credits available. Claim extra hours in the Shift Change tab.</div>
                  ) : (
                    <>
                      <div className="text-[10px] text-[#919191] pb-1">
                        Leave none ticked to use the soonest-expiring first. {credits?.hoursPerDay} h = 1 day.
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
                              · until {formatDay(c.validUntil)}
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
              <span className="text-xs font-bold pt-1">
                Reason{type?.requiresReason ? ' *' : ''}
              </span>
              <Textarea
                placeholder={type?.requiresReason ? 'Required' : 'Optional'}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                maxLength={1000}
                className="!text-xs bg-white w-[170px] h-[76px]"
              />
            </div>

            {type?.allowsAttachment && (
              <div className="flex flex-row gap-2 justify-between items-start">
                <span className="text-xs font-bold pt-1">
                  Attachment{preview.data?.attachmentRequired ? ' *' : ''}
                </span>
                <div className="w-[170px]">
                  <input
                    ref={fileInput}
                    type="file"
                    accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="text-xs w-full file:mr-2 file:rounded file:border-0 file:bg-[#EAEAEA] file:px-2 file:py-1 file:text-xs"
                  />
                  <div className="text-[10px] text-[#919191] mt-1">
                    PNG, JPEG or PDF, max 5 MB
                    {type.attachmentRequiredOver !== null &&
                      ` · required above ${formatDays(type.attachmentRequiredOver)}`}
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
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-[8px] px-3 py-2 text-xs">
              {apiErrorMessage(preview.error)}
            </div>
          )}
          {preview.data && (
            <div className="bg-black text-white rounded-[8px] py-2 px-4 text-[12px]">
              <div className="flex justify-between">
                <span>Leave:</span>
                <span className={`font-bold ${enough ? 'text-[#39F3BE]' : 'text-[#FF6B6B]'}`}>
                  {formatLeaveAmount(preview.data)}
                </span>
              </div>
              {preview.data.credits && (
                <>
                  <div className="flex justify-between pt-1">
                    <span>Credits needed:</span>
                    <span className="font-bold">{formatHours(preview.data.credits.hoursNeeded)}</span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span>Available{creditIds.length ? ' (ticked)' : ''}:</span>
                    <span className={`font-bold ${enough ? 'text-[#39F3BE]' : 'text-[#FF6B6B]'}`}>
                      {formatHours(preview.data.credits.availableHours)}
                    </span>
                  </div>
                </>
              )}
              {preview.data.years.map((y) => (
                <div key={y.year} className="flex justify-between pt-1">
                  <span>Available {preview.data.years.length > 1 ? y.year : ''}:</span>
                  <span className={`font-bold ${y.enough ? 'text-[#39F3BE]' : 'text-[#FF6B6B]'}`}>
                    {formatDays(y.available)}
                    {preview.data.years.length > 1 ? ` (uses ${y.days})` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
          {(needsReason || needsFile) && preview.data && (
            <div className="text-[11px] text-[#B3261E]">
              {needsReason ? 'Please add a reason. ' : ''}
              {needsFile ? 'Please attach a supporting document.' : ''}
            </div>
          )}
          {submit.isError && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-[8px] px-3 py-2 text-xs">
              {apiErrorMessage(submit.error)}
            </div>
          )}
          {success && (
            <div className="bg-green-50 border border-green-200 text-green-800 rounded-[8px] px-3 py-2 text-xs">
              {success}{' '}
              <Link to="/my-requests" className="underline font-semibold">
                View my requests
              </Link>
            </div>
          )}
          <button
            type="submit"
            form="leave-form"
            disabled={!canSubmit}
            className="w-full h-[40px] bg-[#174C3D] text-white rounded-[8px] cursor-pointer disabled:bg-[#EAEAEA] disabled:text-[#999999] disabled:cursor-not-allowed"
          >
            {submit.isPending ? 'Sending...' : 'Submit'}
          </button>
        </div>
      )}
    </div>
  );
};

export default RequestForm;

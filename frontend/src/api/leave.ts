import axiosInstance from '@/utils/axios';
import type { Balance, DayPortion, Holiday, LeaveCategory, LeavePreview, LeaveRequest, LeaveType, RequestStatus } from '@/types/leave';

export type LeaveRequestFields = {
  leaveTypeId: number;
  startDate: string;
  endDate: string;
  startPortion: DayPortion;
  endPortion: DayPortion;
  /** Day type HOURS (Shift Change Leave only): hours of leave, in 0.5 steps. */
  hours?: number;
  reason?: string;
  /** Shift Change Leave: credits to use, comma separated. Empty = soonest-expiring first. */
  creditIds?: string;
};

export type EmployeeBalances = {
  id: number;
  firstName: string;
  lastName: string;
  position: string | null;
  startDate: string;
  balances: Balance[];
  /** Shift Change Credit hours right now (credits are not yearly). */
  shiftCredit: { availableHours: number; reservedHours: number; usedHours: number };
};

export type CalendarPerson = { id: number; firstName: string; lastName: string; position: string | null };

/** An approved leave request as listed under an employee on Leave Balances (Admin and CEO). */
export type ApprovedLeave = {
  id: number;
  startDate: string;
  endDate: string;
  startPortion: DayPortion;
  endPortion: DayPortion;
  totalDays: number;
  hours: number | null;
  /** Days charged to the year asked for (differs from totalDays only across 1 January). */
  daysInYear: number;
  leaveType: { id: number; code: string; name: string; category: LeaveCategory };
};

export type BalanceTransaction = {
  id: number;
  type: string;
  amount: number;
  note: string | null;
  leaveRequestId: number | null;
  createdAt: string;
  actor: { id: number; firstName: string; lastName: string } | null;
};

export const leaveApi = {
  types: async () => (await axiosInstance.get<{ leaveTypes: LeaveType[] }>('/leave-types')).data.leaveTypes,
  myBalances: async (year?: number) =>
    (await axiosInstance.get<{ year: number; balances: Balance[] }>('/leave-balances/me', { params: { year } })).data,
  preview: async (fields: LeaveRequestFields) =>
    (await axiosInstance.post<LeavePreview>('/leave-requests/preview', fields)).data,
  create: async (fields: LeaveRequestFields, file?: File | null) => {
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => v !== undefined && v !== '' && form.append(k, String(v)));
    if (file) form.append('file', file);
    return (
      await axiosInstance.post<{ request: LeaveRequest }>('/leave-requests', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ).data.request;
  },
  mine: async (status?: RequestStatus) =>
    (await axiosInstance.get<{ requests: LeaveRequest[] }>('/leave-requests/mine', { params: { status } })).data.requests,
  /** Home calendar: people whose leave the signed-in user may view (themselves included). */
  calendarPeople: async () =>
    (await axiosInstance.get<{ people: CalendarPerson[] }>('/leave-requests/calendar/people')).data.people,
  calendarFor: async (userId: number) =>
    (await axiosInstance.get<{ requests: LeaveRequest[] }>(`/leave-requests/calendar/${userId}`)).data.requests,
  cancel: async (id: number, reason?: string) =>
    (await axiosInstance.post<{ request: LeaveRequest }>(`/leave-requests/${id}/cancel`, { reason })).data.request,
  attachmentUrl: (requestId: number, attachmentId: number) => `/api/leave-requests/${requestId}/attachments/${attachmentId}`,
  holidays: async (year?: number) =>
    (await axiosInstance.get<{ holidays: Holiday[] }>('/holidays', { params: { year } })).data.holidays,

  // Administrators
  overview: async (year: number) =>
    (await axiosInstance.get<{ year: number; hoursPerDay: number; employees: EmployeeBalances[] }>('/leave-balances', { params: { year } }))
      .data,
  approvedLeave: async (userId: number, year: number) =>
    (await axiosInstance.get<{ year: number; requests: ApprovedLeave[] }>(`/leave-balances/users/${userId}/approved-leave`, { params: { year } }))
      .data.requests,
  allocate: async (year: number) =>
    (await axiosInstance.post<{ created: number }>('/leave-balances/allocate', { year })).data,
  adjust: async (entitlementId: number, days: number, reason: string) =>
    (await axiosInstance.post<{ balance: Balance }>(`/leave-balances/${entitlementId}/adjust`, { days, reason })).data.balance,
  transactions: async (entitlementId: number) =>
    (await axiosInstance.get<{ transactions: BalanceTransaction[] }>(`/leave-balances/${entitlementId}/transactions`)).data
      .transactions,
  addHoliday: async (date: string, name: string) =>
    (await axiosInstance.post<{ holiday: Holiday }>('/holidays', { date, name })).data.holiday,
  deleteHoliday: async (id: number) => axiosInstance.delete(`/holidays/${id}`),
};

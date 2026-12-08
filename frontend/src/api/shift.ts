import axiosInstance from '@/utils/axios';
import type { RequestStatus } from '@/types/leave';
import type { CreditSummary, EmployeeCredits, ShiftChangeRequest, ShiftCredit } from '@/types/shift';
import type { BalanceTransaction } from './leave';

export const shiftApi = {
  claim: async (body: { workDate: string; hours: number; details?: string }) =>
    (await axiosInstance.post<{ request: ShiftChangeRequest }>('/shift-change-requests', body)).data.request,
  mine: async (status?: RequestStatus) =>
    (await axiosInstance.get<{ requests: ShiftChangeRequest[] }>('/shift-change-requests/mine', { params: { status } })).data
      .requests,
  cancel: async (id: number, reason?: string) =>
    (await axiosInstance.post<{ request: ShiftChangeRequest }>(`/shift-change-requests/${id}/cancel`, { reason })).data.request,
  myCredits: async () => (await axiosInstance.get<CreditSummary>('/shift-credits/me')).data,

  // Administrators
  overview: async () =>
    (await axiosInstance.get<{ hoursPerDay: number; employees: EmployeeCredits[] }>('/shift-credits')).data,
  creditsFor: async (userId: number) =>
    (await axiosInstance.get<{ credits: ShiftCredit[] }>(`/shift-credits/users/${userId}`)).data.credits,
  transactions: async (creditId: number) =>
    (await axiosInstance.get<{ transactions: BalanceTransaction[] }>(`/shift-credits/${creditId}/transactions`)).data
      .transactions,
  cancelCredit: async (creditId: number, reason: string) =>
    axiosInstance.post(`/shift-credits/${creditId}/cancel`, { reason }),
};

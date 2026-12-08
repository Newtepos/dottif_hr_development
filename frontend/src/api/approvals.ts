import axiosInstance from '@/utils/axios';
import type { Balance, LeaveRequest, RequestStatus } from '@/types/leave';
import type { CreditSummary, ShiftChangeRequest } from '@/types/shift';

export type TeamRequests = { leave: LeaveRequest[]; shift: ShiftChangeRequest[] };

export const approvalsApi = {
  pending: async () => (await axiosInstance.get<TeamRequests>('/approvals/pending')).data,
  history: async (status?: RequestStatus) =>
    (await axiosInstance.get<TeamRequests>('/approvals/history', { params: { status } })).data,
  summary: async (userId: number, year?: number) =>
    (
      await axiosInstance.get<{ year: number; balances: Balance[]; credits: CreditSummary }>(`/team/${userId}/summary`, {
        params: { year },
      })
    ).data,

  approveLeave: async (id: number) => axiosInstance.post(`/leave-requests/${id}/approve`),
  rejectLeave: async (id: number, reason: string) => axiosInstance.post(`/leave-requests/${id}/reject`, { reason }),
  cancelApprovedLeave: async (id: number, reason: string) =>
    axiosInstance.post(`/leave-requests/${id}/supervisor-cancel`, { reason }),
  approveShift: async (id: number) => axiosInstance.post(`/shift-change-requests/${id}/approve`),
  rejectShift: async (id: number, reason: string) => axiosInstance.post(`/shift-change-requests/${id}/reject`, { reason }),
};

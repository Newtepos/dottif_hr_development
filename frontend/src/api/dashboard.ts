import axiosInstance from '@/utils/axios';
import type { Balance, LeaveRequest } from '@/types/leave';
import type { CreditSummary, ShiftChangeRequest } from '@/types/shift';

export type Dashboard = {
  year: number;
  balances: Balance[];
  credits: Omit<CreditSummary, 'credits'>;
  pending: { leave: LeaveRequest[]; shift: ShiftChangeRequest[] };
  recent: { leave: LeaveRequest[]; shift: ShiftChangeRequest[] };
  team: { pendingApprovals: number; upcoming: LeaveRequest[] } | null;
};

export type AuditEntry = {
  id: number;
  action: string;
  entityType: string;
  entityId: string;
  details: unknown;
  createdAt: string;
  actor: { id: number; firstName: string; lastName: string; email: string } | null;
};

export type LedgerEntry = {
  id: number;
  type: string;
  amount: number;
  unit: 'days' | 'hours';
  note: string | null;
  createdAt: string;
  target: string;
  leaveRequestId: number | null;
  shiftChangeRequestId: number | null;
  user: { id: number; firstName: string; lastName: string };
  actor: { id: number; firstName: string; lastName: string } | null;
};

export type Paged<T> = { items: T[]; total: number; page: number; pageSize: number };

export const dashboardApi = {
  get: async () => (await axiosInstance.get<Dashboard>('/dashboard')).data,
  auditLogs: async (params: Record<string, string | number | undefined>) =>
    (await axiosInstance.get<Paged<AuditEntry>>('/audit-logs', { params })).data,
  auditFilters: async () =>
    (await axiosInstance.get<{ actions: string[]; entityTypes: string[] }>('/audit-logs/filters')).data,
  transactions: async (params: Record<string, string | number | undefined>) =>
    (await axiosInstance.get<Paged<LedgerEntry>>('/transactions', { params })).data,
};

import axiosInstance from '@/utils/axios';
import type { Role, User } from '@/types/auth';

export type SupervisorOption = { id: number; firstName: string; lastName: string; role: Role; position: string | null };

export type UserFilters = { search?: string; role?: Role; status?: 'active' | 'inactive' | 'all' };

export type UserInput = {
  email: string;
  firstName: string;
  lastName: string;
  position: string | null;
  startDate: string;
  role: Role;
  supervisorId: number | null;
  password?: string;
  isActive?: boolean;
};

export const usersApi = {
  list: async (filters: UserFilters) =>
    (await axiosInstance.get<{ users: User[] }>('/users', { params: filters })).data.users,
  get: async (id: number) => (await axiosInstance.get<{ user: User }>(`/users/${id}`)).data.user,
  supervisorOptions: async () =>
    (await axiosInstance.get<{ supervisors: SupervisorOption[] }>('/users/supervisor-options')).data.supervisors,
  create: async (input: UserInput) => (await axiosInstance.post<{ user: User }>('/users', input)).data.user,
  update: async (id: number, input: Partial<UserInput>) =>
    (await axiosInstance.patch<{ user: User }>(`/users/${id}`, input)).data.user,
};

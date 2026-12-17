import { t } from '@/i18n';

export type Role = 'EMPLOYEE' | 'SUPERVISOR' | 'ADMIN' | 'CEO';

export const ROLES: Role[] = ['EMPLOYEE', 'SUPERVISOR', 'ADMIN', 'CEO'];

/** Role name in the chosen language. */
export const roleLabel = (role: Role) => t(`role.${role}`);

/** A user as the API returns it (never includes the password). */
export type User = {
    id: number;
    email: string;
    firstName: string;
    lastName: string;
    position: string | null;
    /** ISO date-time; the calendar date is the first 10 characters. */
    startDate: string;
    role: Role;
    isActive: boolean;
    supervisorId: number | null;
    supervisor: { id: number; firstName: string; lastName: string } | null;
    createdAt: string;
    updatedAt: string;
};

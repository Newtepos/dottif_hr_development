export type Role = 'EMPLOYEE' | 'SUPERVISOR' | 'ADMIN';

export const ROLE_LABELS: Record<Role, string> = {
    EMPLOYEE: 'Employee',
    SUPERVISOR: 'Supervisor',
    ADMIN: 'Administrator',
};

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

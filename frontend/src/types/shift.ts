import type { RequestStatus } from './leave';

export type CreditStatus = 'PENDING' | 'AVAILABLE' | 'RESERVED' | 'USED' | 'EXPIRED' | 'CANCELLED';

export type ShiftCredit = {
  id: number;
  status: CreditStatus;
  hours: number;
  reservedHours: number;
  usedHours: number;
  availableHours: number;
  issuedAt: string;
  expiresAt: string;
  /** Last day the credit can be used ('YYYY-MM-DD'). */
  validUntil: string;
  expiringSoon: boolean;
  workDate: string;
  shiftChangeRequestId: number;
};

export type CreditSummary = {
  hoursPerDay: number;
  availableHours: number;
  availableDays: number;
  reservedHours: number;
  expiringSoon: ShiftCredit[];
  credits: ShiftCredit[];
};

type PersonRef = { id: number; firstName: string; lastName: string };

export type ShiftChangeRequest = {
  id: number;
  status: RequestStatus;
  workDate: string;
  hours: number;
  details: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  userId: number;
  user: PersonRef & { position: string | null };
  reviewer: PersonRef | null;
  cancelledBy: PersonRef | null;
  credit: { id: number; status: CreditStatus; expiresAt: string; validUntil: string } | null;
};

export type EmployeeCredits = {
  id: number;
  firstName: string;
  lastName: string;
  position: string | null;
  availableHours: number;
  reservedHours: number;
  usedHours: number;
  expiringSoonHours: number;
  creditCount: number;
};

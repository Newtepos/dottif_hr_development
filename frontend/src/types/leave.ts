/** HOURS: Shift Change Leave only, part of a single day (see LeaveRequest.hours). */
export type DayPortion = 'FULL_DAY' | 'MORNING' | 'AFTERNOON' | 'HOURS';
export type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type LeaveCategory = 'ANNUAL' | 'BUSINESS' | 'MEDICAL' | 'SHIFT_CHANGE';

export type LeaveType = {
  id: number;
  code: string;
  name: string;
  category: LeaveCategory;
  maxDaysPerYear: number | null;
  requiresReason: boolean;
  allowsAttachment: boolean;
  attachmentRequiredOver: number | null;
  parentId: number | null;
};

export type Balance = {
  id: number;
  year: number;
  leaveType: { id: number; code: string; name: string; category: LeaveCategory };
  allocatedDays: number;
  reservedDays: number;
  usedDays: number;
  availableDays: number;
};

type PersonRef = { id: number; firstName: string; lastName: string };

export type LeaveRequest = {
  id: number;
  status: RequestStatus;
  startDate: string;
  endDate: string;
  startPortion: DayPortion;
  endPortion: DayPortion;
  totalDays: number;
  /** Hourly Shift Change Leave: hours requested (totalDays is then 0). Null otherwise. */
  hours: number | null;
  reason: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  userId: number;
  user: PersonRef & { position: string | null; supervisorId: number | null };
  leaveType: { id: number; code: string; name: string; category: LeaveCategory };
  reviewer: PersonRef | null;
  cancelledBy: PersonRef | null;
  yearSplits: { year: number; days: number }[];
  attachments: { id: number; originalName: string; mimeType: string; sizeBytes: number; createdAt: string }[];
  /** Shift Change Leave: the credits holding or paying for this request. */
  creditUsages: { creditId: number; hours: number; workDate: string; validUntil: string }[];
};

export type LeavePreview = {
  totalDays: number;
  /** Hourly Shift Change Leave: hours requested. Null otherwise. */
  hours: number | null;
  days: { date: string; amount: number }[];
  years: { year: number; days: number; available: number; enough: boolean }[];
  attachmentRequired: boolean;
  /** Present for Shift Change Leave, which is paid in credit hours. */
  credits?: { hoursPerDay: number; hoursNeeded: number; availableHours: number; enough: boolean };
};

export type Holiday = { id: number; date: string; name: string };

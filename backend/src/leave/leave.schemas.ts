import { z } from 'zod';

const portion = z.enum(['FULL_DAY', 'MORNING', 'AFTERNOON']);
const isoDate = z.iso.date('Use the format YYYY-MM-DD');

/** Multipart form fields arrive as strings, hence the coercion. */
export const leaveRequestSchema = z.object({
  leaveTypeId: z.coerce.number().int().positive(),
  startDate: isoDate,
  endDate: isoDate,
  startPortion: portion.default('FULL_DAY'),
  endPortion: portion.default('FULL_DAY'),
  reason: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((v) => (v ? v : undefined)),
  /** Shift Change Leave only: credits to use, as "3,7" (multipart) or [3, 7]. Empty = soonest-expiring first. */
  creditIds: z
    .union([z.string(), z.array(z.coerce.number())])
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined;
      const ids = (Array.isArray(v) ? v : v.split(',')).map(Number).filter((n) => Number.isInteger(n) && n > 0);
      return ids.length ? ids : undefined;
    }),
});
export type LeaveRequestInput = z.infer<typeof leaveRequestSchema>;

export const cancelSchema = z.object({
  reason: z.string().trim().max(1000).optional(),
});
export type CancelInput = z.infer<typeof cancelSchema>;

export const listMineSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']).optional(),
});

export const yearQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

export const adjustSchema = z.object({
  days: z
    .number()
    .refine((n) => n !== 0 && Number.isInteger(n * 2), 'Use whole or half days, not zero')
    .refine((n) => Math.abs(n) <= 365, 'Too large'),
  reason: z.string().trim().min(3, 'A reason is required').max(500),
});
export type AdjustInput = z.infer<typeof adjustSchema>;

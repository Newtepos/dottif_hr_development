import { z } from 'zod';

export const shiftChangeSchema = z.object({
  workDate: z.iso.date('Use the format YYYY-MM-DD'),
  hours: z
    .number()
    .min(0.5, 'At least 0.5 hours')
    .max(24, 'At most 24 hours')
    .refine((n) => Number.isInteger(n * 2), 'Use steps of 0.5 hours'),
  details: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((v) => (v ? v : undefined)),
});
export type ShiftChangeInput = z.infer<typeof shiftChangeSchema>;

export const rejectSchema = z.object({
  reason: z.string().trim().min(3, 'Please give a reason').max(1000),
});
export type RejectInput = z.infer<typeof rejectSchema>;

export const creditCancelSchema = z.object({
  reason: z.string().trim().min(3, 'A reason is required').max(500),
});

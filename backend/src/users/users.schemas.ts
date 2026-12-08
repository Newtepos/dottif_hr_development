import { z } from 'zod';
import { Role } from '../generated/prisma/enums.js';
import { passwordRule } from '../auth/auth.schemas.js';

const name = z.string().trim().min(1, 'Required').max(100);
const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email'));
/** YYYY-MM-DD, stored as a calendar date. */
const isoDate = z.iso.date('Use the format YYYY-MM-DD');
const role = z.enum(Role);
const supervisorId = z.number().int().positive().nullable();

export const createUserSchema = z.object({
  email,
  password: passwordRule,
  firstName: name,
  lastName: name,
  position: z.string().trim().max(100).nullable().optional(),
  startDate: isoDate,
  role: role.default('EMPLOYEE'),
  supervisorId: supervisorId.optional(),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z
  .object({
    email,
    firstName: name,
    lastName: name,
    position: z.string().trim().max(100).nullable(),
    startDate: isoDate,
    role,
    supervisorId,
    isActive: z.boolean(),
    /** Admin password reset. */
    password: passwordRule,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const listUsersSchema = z.object({
  search: z.string().trim().max(100).optional(),
  role: role.optional(),
  status: z.enum(['active', 'inactive', 'all']).default('active'),
});
export type ListUsersQuery = z.infer<typeof listUsersSchema>;

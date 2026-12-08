import type { Prisma } from '../generated/prisma/client.js';

/** Fields that are safe to return to the browser. Never includes passwordHash. */
export const publicUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  position: true,
  startDate: true,
  role: true,
  isActive: true,
  supervisorId: true,
  supervisor: { select: { id: true, firstName: true, lastName: true } },
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{
  select: typeof publicUserSelect;
}>;

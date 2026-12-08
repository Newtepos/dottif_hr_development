import type { Role } from '../generated/prisma/client.js';

/** The signed-in user, loaded fresh from the database on every request. */
export interface AuthUser {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  supervisorId: number | null;
}

export interface JwtPayload {
  sub: number;
}

export const SESSION_COOKIE = 'dottif_session';
export const SESSION_HOURS = 8;

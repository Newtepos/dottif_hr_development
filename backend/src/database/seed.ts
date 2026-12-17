/**
 * Seeds reference data and demo accounts. Safe to run more than once (upserts).
 *   npm run db:seed          (development, runs this file with tsx)
 *   npm run db:seed:prod     (production image, runs the compiled dist/database/seed.js)
 *
 * Demo accounts (development only) all use the password in SEED_PASSWORD (default: ChangeMe123!).
 */
import 'dotenv/config';
import argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  PrismaClient,
  LeaveCategory,
  Role,
} from '../generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const leaveTypes = [
  {
    code: 'ANNUAL',
    name: 'Annual Leave',
    category: LeaveCategory.ANNUAL,
    maxDaysPerYear: null,
    requiresReason: false,
    allowsAttachment: false,
    attachmentRequiredOver: null,
    sortOrder: 1,
  },
  {
    code: 'BUSINESS',
    name: 'Business Leave',
    category: LeaveCategory.BUSINESS,
    maxDaysPerYear: 6,
    requiresReason: true, // pending business rule 5
    allowsAttachment: true,
    attachmentRequiredOver: null,
    sortOrder: 2,
  },
  {
    code: 'MEDICAL',
    name: 'Medical Leave',
    category: LeaveCategory.MEDICAL,
    maxDaysPerYear: 30,
    requiresReason: false,
    allowsAttachment: true,
    attachmentRequiredOver: 3,
    sortOrder: 3,
  },
  {
    code: 'SHIFT_CHANGE',
    name: 'Shift Change Leave',
    category: LeaveCategory.SHIFT_CHANGE,
    maxDaysPerYear: null,
    requiresReason: false,
    allowsAttachment: false,
    attachmentRequiredOver: null,
    sortOrder: 4,
  },
];

async function main() {
  for (const lt of leaveTypes) {
    await prisma.leaveType.upsert({
      where: { code: lt.code },
      update: lt,
      create: lt,
    });
  }
  console.log(`Leave types: ${leaveTypes.map((l) => l.code).join(', ')}`);

  if (process.env.NODE_ENV === 'production' && !process.env.SEED_PASSWORD) {
    throw new Error(
      'Set SEED_PASSWORD to the first admin password before seeding production.',
    );
  }
  const passwordHash = await argon2.hash(
    process.env.SEED_PASSWORD ?? 'ChangeMe123!',
  );

  const admin = await prisma.user.upsert({
    where: { email: 'admin@dottif.local' },
    update: {},
    create: {
      email: 'admin@dottif.local',
      passwordHash,
      firstName: 'System',
      lastName: 'Admin',
      position: 'HR Administrator',
      startDate: new Date('2020-01-01'),
      role: Role.ADMIN,
    },
  });

  if (process.env.NODE_ENV === 'production') {
    console.log(
      `Production: created admin ${admin.email} only. Change its password after first login.`,
    );
    return;
  }

  const supervisor = await prisma.user.upsert({
    where: { email: 'supervisor@dottif.local' },
    update: {},
    create: {
      email: 'supervisor@dottif.local',
      passwordHash,
      firstName: 'Somchai',
      lastName: 'Supervisor',
      position: 'Team Lead',
      startDate: new Date('2019-03-15'),
      role: Role.SUPERVISOR,
    },
  });

  // CEO: own leave like an employee, plus a view-only Admin > Leave Balances page.
  const ceo = await prisma.user.upsert({
    where: { email: 'ceo@dottif.local' },
    update: {},
    create: {
      email: 'ceo@dottif.local',
      passwordHash,
      firstName: 'Chaiwat',
      lastName: 'CEO',
      position: 'Chief Executive Officer',
      startDate: new Date('2018-01-01'),
      role: Role.CEO,
    },
  });

  const employees = [
    // Over 3 years of service on 1 Jan: 8 days of Annual Leave
    {
      email: 'senior@dottif.local',
      firstName: 'Suda',
      lastName: 'Senior',
      position: 'Developer',
      startDate: '2021-06-01',
    },
    // Under 3 years: 6 days
    {
      email: 'junior@dottif.local',
      firstName: 'Niran',
      lastName: 'Junior',
      position: 'Developer',
      startDate: '2024-02-10',
    },
    // Joined mid-year: prorated (proposal example: July = 3 days)
    {
      email: 'newhire@dottif.local',
      firstName: 'Ploy',
      lastName: 'Newhire',
      position: 'QA Engineer',
      startDate: '2026-07-15',
    },
  ];

  for (const e of employees) {
    await prisma.user.upsert({
      where: { email: e.email },
      update: {},
      create: {
        ...e,
        startDate: new Date(e.startDate),
        passwordHash,
        role: Role.EMPLOYEE,
        supervisorId: supervisor.id,
      },
    });
  }
  console.log(
    `Users: ${admin.email}, ${ceo.email}, ${supervisor.email}, ${employees.map((e) => e.email).join(', ')}`,
  );
  // Leave entitlements are allocated by the yearly allocation job (Stage 3), not seeded.
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types.js';
import { LeaveBalanceService } from '../src/leave/leave-balance.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, loginAs } from './app-factory.js';
import { daysAgo } from './test-dates.js';

type Agent = Awaited<ReturnType<typeof loginAs>>;

describe('Dashboard, audit log and yearly reset (e2e)', () => {
  let app: INestApplication<App>;
  let junior: Agent;
  let supervisor: Agent;
  let admin: Agent;

  beforeAll(async () => {
    app = await createTestApp();
    [junior, supervisor, admin] = await Promise.all([
      loginAs(app, 'junior@dottif.local'),
      loginAs(app, 'supervisor@dottif.local'),
      loginAs(app, 'admin@dottif.local'),
    ]);
  });

  afterAll(async () => {
    await app.close();
  });

  it('dashboard shows balances, credits and pending requests; team info only for supervisors', async () => {
    await junior.post('/api/shift-change-requests').send({ workDate: daysAgo(10), hours: 1.5 }).expect(201);
    const res = await junior.get('/api/dashboard').expect(200);
    expect(res.body.balances.map((b: { leaveType: { code: string } }) => b.leaveType.code)).toContain('ANNUAL');
    expect(res.body.credits).toHaveProperty('availableHours');
    expect(res.body.pending.shift.some((r: { workDate: string }) => r.workDate === daysAgo(10))).toBe(true);
    expect(res.body.team).toBeNull();

    const sup = await supervisor.get('/api/dashboard').expect(200);
    expect(sup.body.team.pendingApprovals).toBeGreaterThan(0);
  });

  it('CEO views every leave balance, but cannot open its history, allocate or adjust', async () => {
    const ceo = await loginAs(app, 'ceo@dottif.local');
    const year = new Date().getFullYear();
    const overview = await ceo.get(`/api/leave-balances?year=${year}`).expect(200);
    expect(overview.body.employees.length).toBeGreaterThan(0);
    const balance = overview.body.employees.flatMap((e: { balances: { id: number }[] }) => e.balances)[0];
    await ceo.get(`/api/leave-balances/${balance.id}/transactions`).expect(403);
    await ceo.post('/api/leave-balances/allocate').send({ year }).expect(403);
    await ceo.post(`/api/leave-balances/${balance.id}/adjust`).send({ days: 1, reason: 'Bonus day' }).expect(403);
    // Approved leave per employee (Admin and CEO only)
    const employee = overview.body.employees[0];
    const approved = await ceo.get(`/api/leave-balances/users/${employee.id}/approved-leave?year=${year}`).expect(200);
    expect(Array.isArray(approved.body.requests)).toBe(true);
    await admin.get(`/api/leave-balances/users/${employee.id}/approved-leave`).expect(200);
    await junior.get(`/api/leave-balances/users/${employee.id}/approved-leave`).expect(403);
    // Nothing else from the Admin menu
    await ceo.get('/api/users').expect(403);
    await ceo.get('/api/audit-logs').expect(403);
    await junior.get(`/api/leave-balances?year=${year}`).expect(403);
  });

  it('Home calendar: admin and CEO see everyone, supervisors their team, employees only themselves', async () => {
    const ceo = await loginAs(app, 'ceo@dottif.local');
    const names = async (agent: Agent) =>
      ((await agent.get('/api/leave-requests/calendar/people').expect(200)).body.people as { firstName: string }[]).map((p) => p.firstName);
    const everyone = await names(admin);
    expect(everyone).toEqual(await names(ceo));
    expect(everyone).toEqual(expect.arrayContaining(['System', 'Somchai', 'Niran', 'Chaiwat']));
    const team = await names(supervisor);
    expect(team).toEqual(expect.arrayContaining(['Niran', 'Ploy', 'Somchai', 'Suda']));
    expect(team).not.toContain('System');
    expect(team).not.toContain('Chaiwat');
    expect(await names(junior)).toEqual(['Niran']);

    const people = (await admin.get('/api/leave-requests/calendar/people').expect(200)).body.people as { id: number; firstName: string }[];
    const id = (name: string) => people.find((p) => p.firstName === name)!.id;
    const niran = await supervisor.get(`/api/leave-requests/calendar/${id('Niran')}`).expect(200);
    expect(niran.body.requests.every((r: { reason: string | null; attachments: unknown[] }) => r.reason === null && r.attachments.length === 0)).toBe(true);
    await ceo.get(`/api/leave-requests/calendar/${id('Niran')}`).expect(200);
    await supervisor.get(`/api/leave-requests/calendar/${id('System')}`).expect(403); // not on their team
    await junior.get(`/api/leave-requests/calendar/${id('Suda')}`).expect(403);
    await junior.get(`/api/leave-requests/calendar/${id('Niran')}`).expect(200); // themselves
  });

  it('audit log is admin-only, filterable and paged', async () => {
    await junior.get('/api/audit-logs').expect(403);
    const all = await admin.get('/api/audit-logs?pageSize=5').expect(200);
    expect(all.body.items).toHaveLength(Math.min(5, all.body.total));
    expect(all.body.total).toBeGreaterThan(0);
    const filters = await admin.get('/api/audit-logs/filters').expect(200);
    expect(filters.body.actions).toContain('SHIFT_CHANGE_SUBMITTED');
    const only = await admin.get('/api/audit-logs?action=SHIFT_CHANGE_SUBMITTED').expect(200);
    expect(only.body.items.every((i: { action: string }) => i.action === 'SHIFT_CHANGE_SUBMITTED')).toBe(true);
    const byName = await admin.get('/api/audit-logs?search=niran').expect(200);
    expect(byName.body.items.every((i: { actor: { firstName: string } }) => i.actor.firstName === 'Niran')).toBe(true);
  });

  it('transaction history covers leave balances and credits', async () => {
    await junior.get('/api/transactions').expect(403);
    const leave = await admin.get('/api/transactions?kind=leave&type=ALLOCATE&pageSize=3').expect(200);
    expect(leave.body.items[0]).toMatchObject({ type: 'ALLOCATE', unit: 'days' });
    const credit = await admin.get('/api/transactions?kind=credit').expect(200);
    expect(credit.body.items.every((i: { unit: string }) => i.unit === 'hours')).toBe(true);
  });

  it('yearly reset allocates the new year once, keeps old years, and logs it', async () => {
    const balances = app.get(LeaveBalanceService);
    const prisma = app.get(PrismaService);
    const year = balances.currentYear();
    // Simulate the first run of a new year: this year's rows don't exist yet.
    const users = await prisma.user.findMany({ where: { isActive: true }, select: { id: true } });
    const old = await prisma.leaveEntitlement.count({ where: { year: year - 1 } });
    const unused = await prisma.leaveEntitlement.findMany({ where: { year, reservedDays: 0, usedDays: 0 }, select: { id: true } });
    await prisma.balanceTransaction.deleteMany({ where: { entitlementId: { in: unused.map((u) => u.id) } } });
    await prisma.leaveEntitlement.deleteMany({ where: { id: { in: unused.map((u) => u.id) } } });

    const first = await balances.yearlyReset();
    expect(first.created).toBeGreaterThanOrEqual(unused.length); // plus anyone who had no balances yet
    expect(await prisma.leaveEntitlement.count({ where: { year } })).toBeGreaterThanOrEqual(users.length * 3);
    const again = await balances.yearlyReset();
    expect(again.created).toBe(0); // no duplicates
    expect(await prisma.leaveEntitlement.count({ where: { year: year - 1 } })).toBe(old);
    const log = await prisma.auditLog.findFirst({ where: { action: 'YEARLY_ALLOCATION', entityId: String(year) } });
    expect(log?.details).toMatchObject({ year, created: first.created });
  });
});

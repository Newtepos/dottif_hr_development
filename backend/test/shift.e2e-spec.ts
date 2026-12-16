import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, loginAs } from './app-factory.js';

type Agent = Awaited<ReturnType<typeof loginAs>>;
type Credit = { id: number; status: string; hours: number; reservedHours: number; usedHours: number; availableHours: number; validUntil: string; expiringSoon: boolean };

describe('Shift Change requests and credits (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let newhire: Agent;
  let junior: Agent;
  let supervisor: Agent;
  let admin: Agent;
  let shiftLeaveType: number;

  const claim = (agent: Agent, workDate: string, hours: number, details?: string) =>
    agent.post('/api/shift-change-requests').send({ workDate, hours, details });

  /** Submits and approves a claim, returning the issued credit. */
  const earn = async (agent: Agent, workDate: string, hours: number): Promise<Credit> => {
    const res = await claim(agent, workDate, hours).expect(201);
    await supervisor.post(`/api/shift-change-requests/${res.body.request.id}/approve`).expect(200);
    const me = await agent.get('/api/shift-credits/me').expect(200);
    return me.body.credits.find((c: Credit & { shiftChangeRequestId: number }) => c.shiftChangeRequestId === res.body.request.id);
  };

  const credits = async (agent: Agent) => (await agent.get('/api/shift-credits/me').expect(200)).body;

  const leave = (agent: Agent, fields: Record<string, string | number>) => {
    const req = agent.post('/api/leave-requests');
    for (const [k, v] of Object.entries({ leaveTypeId: shiftLeaveType, ...fields })) req.field(k, String(v));
    return req;
  };

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    [newhire, junior, supervisor, admin] = await Promise.all([
      loginAs(app, 'newhire@dottif.local'),
      loginAs(app, 'junior@dottif.local'),
      loginAs(app, 'supervisor@dottif.local'),
      loginAs(app, 'admin@dottif.local'),
    ]);
    const res = await junior.get('/api/leave-types').expect(200);
    shiftLeaveType = res.body.leaveTypes.find((t: { code: string }) => t.code === 'SHIFT_CHANGE').id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('validates claims: half-hour steps, worked dates only, no duplicates', async () => {
    await claim(newhire, '2026-11-02', 2.25).expect(400);
    await claim(newhire, '2099-01-01', 2).expect(400); // future
    await claim(newhire, '2026-07-01', 2).expect(400); // before start date (15 Jul 2026)
    await claim(newhire, '2026-11-02', 3, 'Release night').expect(201);
    await claim(newhire, '2026-11-02', 1).expect(400); // same day again
  });

  it('only the assigned supervisor can approve, never the employee', async () => {
    const res = await claim(junior, '2026-11-03', 4).expect(201);
    const id = res.body.request.id;
    await junior.post(`/api/shift-change-requests/${id}/approve`).expect(403);
    await admin.post(`/api/shift-change-requests/${id}/approve`).expect(403); // admin is not junior's supervisor
    await supervisor.post(`/api/shift-change-requests/${id}/reject`).send({ reason: '' }).expect(400);
    await supervisor.post(`/api/shift-change-requests/${id}/reject`).send({ reason: 'Not pre-approved' }).expect(200);
    await supervisor.post(`/api/shift-change-requests/${id}/approve`).expect(400); // no longer pending
    expect((await credits(junior)).credits).toHaveLength(0);
  });

  it('issues a credit on approval, valid for one month', async () => {
    const pending = await supervisor.get('/api/shift-change-requests/team/pending').expect(200);
    const req = pending.body.requests.find((r: { workDate: string }) => r.workDate === '2026-11-02');
    await supervisor.post(`/api/shift-change-requests/${req.id}/approve`).expect(200);
    const body = await credits(newhire);
    expect(body.availableHours).toBe(3);
    const c: Credit = body.credits[0];
    expect(c.status).toBe('AVAILABLE');
    // Approved today (company time zone): valid through the same date next month.
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
    const [y, m, d] = today.split('-').map(Number);
    const next = new Date(Date.UTC(y, m, 1));
    const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
    expect(c.validUntil).toBe(`${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`);
  });

  it('employees cancel their own pending claims only', async () => {
    const res = await claim(newhire, '2026-11-04', 1).expect(201);
    await junior.post(`/api/shift-change-requests/${res.body.request.id}/cancel`).send({}).expect(403);
    const ok = await newhire.post(`/api/shift-change-requests/${res.body.request.id}/cancel`).send({}).expect(200);
    expect(ok.body.request.status).toBe('CANCELLED');
  });

  it('Shift Change Leave reserves credits, soonest expiry first, and cancelling releases them', async () => {
    await earn(newhire, '2026-11-05', 4); // newhire now has 3 + 4 = 7 hours
    // 1 day = 8 hours: not enough
    const short = await newhire
      .post('/api/leave-requests/preview')
      .send({ leaveTypeId: shiftLeaveType, startDate: '2027-06-07', endDate: '2027-06-07' })
      .expect(200);
    expect(short.body.credits).toMatchObject({ hoursNeeded: 8, availableHours: 7, enough: false });
    await leave(newhire, { startDate: '2027-06-07', endDate: '2027-06-07' }).expect(400);

    // Half a day = 4 hours, taken from the 3 h credit (expires first) plus 1 h of the 4 h credit
    await prisma.shiftCredit.updateMany({ where: { hours: 3, user: { email: 'newhire@dottif.local' } }, data: { expiresAt: new Date(Date.now() + 3 * 86_400_000) } });
    const res = await leave(newhire, { startDate: '2027-06-07', endDate: '2027-06-07', startPortion: 'MORNING' }).expect(201);
    expect(res.body.request.totalDays).toBe(0.5);
    expect(res.body.request.creditUsages.map((u: { hours: number }) => u.hours)).toEqual([3, 1]);
    let body = await credits(newhire);
    expect(body.availableHours).toBe(3);
    const small = body.credits.find((c: Credit) => c.hours === 3);
    expect(small.status).toBe('RESERVED');

    await newhire.post(`/api/leave-requests/${res.body.request.id}/cancel`).send({}).expect(200);
    body = await credits(newhire);
    expect(body.availableHours).toBe(7);
    expect(body.credits.every((c: Credit) => c.status === 'AVAILABLE' && c.reservedHours === 0)).toBe(true);
    expect(body.expiringSoon.map((c: Credit) => c.hours)).toEqual([3]);
  });

  it('uses only the credits the employee picked', async () => {
    const { credits: list } = await credits(newhire);
    const four = list.find((c: Credit) => c.hours === 4);
    const res = await leave(newhire, { startDate: '2027-06-08', endDate: '2027-06-08', startPortion: 'AFTERNOON', creditIds: String(four.id) }).expect(201);
    expect(res.body.request.creditUsages).toEqual([expect.objectContaining({ creditId: four.id, hours: 4 })]);
    await newhire.post(`/api/leave-requests/${res.body.request.id}/cancel`).send({}).expect(200);
  });

  it('takes Shift Change Leave by the hour on a single day', async () => {
    const day = '2027-06-10';
    const preview = await newhire
      .post('/api/leave-requests/preview')
      .send({ leaveTypeId: shiftLeaveType, startDate: day, endDate: day, startPortion: 'HOURS', hours: 2 })
      .expect(200);
    expect(preview.body).toMatchObject({ totalDays: 0, hours: 2 });
    expect(preview.body.credits).toMatchObject({ hoursNeeded: 2, availableHours: 7, enough: true });

    // Rejected: no hours, a full day or more, more than one day, other leave types
    await leave(newhire, { startDate: day, endDate: day, startPortion: 'HOURS' }).expect(400);
    await leave(newhire, { startDate: day, endDate: day, startPortion: 'HOURS', hours: 8 }).expect(400);
    await leave(newhire, { startDate: day, endDate: day, startPortion: 'HOURS', hours: 1.25 }).expect(400);
    await leave(newhire, { startDate: day, endDate: '2027-06-11', startPortion: 'HOURS', hours: 2 }).expect(400);
    const types = await newhire.get('/api/leave-types').expect(200);
    const annual = types.body.leaveTypes.find((t: { code: string }) => t.code === 'ANNUAL').id;
    await leave(newhire, { leaveTypeId: annual, startDate: day, endDate: day, startPortion: 'HOURS', hours: 2 }).expect(400);

    const res = await leave(newhire, { startDate: day, endDate: day, startPortion: 'HOURS', hours: 2 }).expect(201);
    expect(res.body.request).toMatchObject({ startPortion: 'HOURS', endPortion: 'HOURS', totalDays: 0, hours: 2 });
    expect(res.body.request.creditUsages.reduce((sum: number, u: { hours: number }) => sum + u.hours, 0)).toBe(2);
    expect((await credits(newhire)).availableHours).toBe(5);

    // The rest of the day can still be taken, but not more than one working day in total.
    await leave(newhire, { startDate: day, endDate: day }).expect(400); // full day
    await leave(newhire, { startDate: day, endDate: day, startPortion: 'HOURS', hours: 7 }).expect(400); // 2 + 7 > 8
    const more = await leave(newhire, { startDate: day, endDate: day, startPortion: 'HOURS', hours: 1 }).expect(201);

    for (const id of [res.body.request.id, more.body.request.id]) {
      await newhire.post(`/api/leave-requests/${id}/cancel`).send({}).expect(200);
    }
    expect((await credits(newhire)).availableHours).toBe(7);
  });

  it('expires credits; a credit that expires while reserved stays Expired when released', async () => {
    const { credits: list } = await credits(newhire);
    const three = list.find((c: Credit) => c.hours === 3);
    const four = list.find((c: Credit) => c.hours === 4);
    const res = await leave(newhire, { startDate: '2027-06-09', endDate: '2027-06-09', startPortion: 'MORNING', creditIds: String(three.id) + ',' + String(four.id) }).expect(201);

    // Both credits pass their expiry date while the request is pending.
    await prisma.shiftCredit.updateMany({ where: { id: { in: [three.id, four.id] } }, data: { expiresAt: new Date(Date.now() - 1000) } });
    let body = await credits(newhire);
    expect(body.availableHours).toBe(0);
    const s = Object.fromEntries(body.credits.map((c: Credit) => [c.id, c.status]));
    expect(s[three.id]).toBe('RESERVED'); // fully held
    expect(s[four.id]).toBe('RESERVED'); // 1 h held, the other 3 h written off

    await newhire.post(`/api/leave-requests/${res.body.request.id}/cancel`).send({}).expect(200);
    body = await credits(newhire);
    expect(body.availableHours).toBe(0);
    expect(body.credits.filter((c: Credit) => [three.id, four.id].includes(c.id)).every((c: Credit) => c.status === 'EXPIRED')).toBe(true);

    const ledger = await admin.get(`/api/shift-credits/${four.id}/transactions`).expect(200);
    const types = ledger.body.transactions.map((t: { type: string; amount: number }) => `${t.type}:${t.amount}`);
    expect(types).toContain('ISSUE:4');
    expect(types).toContain('EXPIRE:-3');
    expect(types).toContain('EXPIRE:-1');
    const sum = ledger.body.transactions.reduce((a: number, t: { amount: number }) => a + t.amount, 0);
    expect(sum).toBe(0);
  });

  it('admins see credit totals and can cancel a credit with a reason', async () => {
    const credit = await earn(newhire, '2026-11-06', 2);
    await newhire.get('/api/shift-credits').expect(403);
    const overview = await admin.get('/api/shift-credits').expect(200);
    const row = overview.body.employees.find((e: { firstName: string }) => e.firstName === 'Ploy');
    expect(row.availableHours).toBe(2);

    await admin.post(`/api/shift-credits/${credit.id}/cancel`).send({ reason: '' }).expect(400);
    await admin.post(`/api/shift-credits/${credit.id}/cancel`).send({ reason: 'Entered twice' }).expect(200);
    const body = await credits(newhire);
    expect(body.availableHours).toBe(0);
    expect(body.credits.find((c: Credit) => c.id === credit.id).status).toBe('CANCELLED');
    const log = await prisma.auditLog.findFirst({ where: { action: 'SHIFT_CREDIT_CANCELLED', entityId: String(credit.id) } });
    expect(log).not.toBeNull();
  });
});

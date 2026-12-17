import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types.js';
import { MailService } from '../src/mail/mail.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, loginAs } from './app-factory.js';
import { daysAgo } from './test-dates.js';

type Agent = Awaited<ReturnType<typeof loginAs>>;
type Balance = { leaveType: { code: string }; reservedDays: number; usedDays: number; availableDays: number };

describe('Approvals and email (e2e)', () => {
  let app: INestApplication<App>;
  let mail: MailService;
  let prisma: PrismaService;
  let senior: Agent;
  let supervisor: Agent;
  let admin: Agent;
  let types: Record<string, number>;

  const annual = async (agent: Agent): Promise<Balance> => {
    const res = await agent.get('/api/leave-balances/me?year=2027').expect(200);
    return res.body.balances.find((b: Balance) => b.leaveType.code === 'ANNUAL');
  };
  const submit = (agent: Agent, fields: Record<string, string | number>) => {
    const req = agent.post('/api/leave-requests');
    for (const [k, v] of Object.entries({ leaveTypeId: types.ANNUAL, ...fields })) req.field(k, String(v));
    return req;
  };
  const lastMail = () => mail.outbox[mail.outbox.length - 1];

  beforeAll(async () => {
    app = await createTestApp();
    mail = app.get(MailService);
    prisma = app.get(PrismaService);
    [senior, supervisor, admin] = await Promise.all([
      loginAs(app, 'senior@dottif.local'),
      loginAs(app, 'supervisor@dottif.local'),
      loginAs(app, 'admin@dottif.local'),
    ]);
    const res = await senior.get('/api/leave-types').expect(200);
    types = Object.fromEntries(res.body.leaveTypes.map((t: { code: string; id: number }) => [t.code, t.id]));
  });

  afterAll(async () => {
    await app.close();
  });

  it('emails the supervisor on submit, with a review link', async () => {
    mail.outbox.length = 0;
    const res = await submit(senior, { startDate: '2027-09-06', endDate: '2027-09-07', reason: 'Family trip' }).expect(201);
    expect(mail.outbox).toHaveLength(1);
    const m = lastMail();
    expect(m.to).toBe('supervisor@dottif.local');
    expect(m.subject).toBe('New Annual Leave from Suda Senior');
    expect(m.text).toContain('6 Sept 2027 to 7 Sept 2027 · 2 days');
    expect(m.text).toContain(`/leave-approval?leave=${res.body.request.id}`);

    const pending = await supervisor.get('/api/approvals/pending').expect(200);
    expect(pending.body.leave.map((r: { id: number }) => r.id)).toContain(res.body.request.id);
  });

  it('only the assigned supervisor approves; approval uses the reserved days and emails the employee', async () => {
    const before = await annual(senior);
    const { body } = await supervisor.get('/api/approvals/pending').expect(200);
    const id = body.leave.find((r: { startDate: string }) => r.startDate === '2027-09-06').id;

    await senior.post(`/api/leave-requests/${id}/approve`).expect(403); // own request
    await admin.post(`/api/leave-requests/${id}/approve`).expect(403); // not the assigned supervisor
    mail.outbox.length = 0;
    const ok = await supervisor.post(`/api/leave-requests/${id}/approve`).expect(200);
    expect(ok.body.request.status).toBe('APPROVED');
    await supervisor.post(`/api/leave-requests/${id}/approve`).expect(400); // twice

    const after = await annual(senior);
    expect(after.reservedDays).toBe(before.reservedDays - 2);
    expect(after.usedDays).toBe(before.usedDays + 2);
    expect(after.availableDays).toBe(before.availableDays);
    expect(lastMail()).toMatchObject({ to: 'senior@dottif.local', subject: 'Your Annual Leave was approved' });

    // An employee can no longer cancel it themselves
    await senior.post(`/api/leave-requests/${id}/cancel`).send({}).expect(400);
  });

  it('supervisor cancels an approved request with a reason: days restored, employee emailed', async () => {
    const before = await annual(senior);
    const { body } = await supervisor.get('/api/approvals/history?status=APPROVED').expect(200);
    const id = body.leave.find((r: { startDate: string }) => r.startDate === '2027-09-06').id;
    await supervisor.post(`/api/leave-requests/${id}/supervisor-cancel`).send({ reason: '' }).expect(400);
    mail.outbox.length = 0;
    await supervisor.post(`/api/leave-requests/${id}/supervisor-cancel`).send({ reason: 'Project deadline moved' }).expect(200);
    const after = await annual(senior);
    expect(after.usedDays).toBe(before.usedDays - 2);
    expect(after.availableDays).toBe(before.availableDays + 2);
    expect(lastMail().to).toBe('senior@dottif.local');
    expect(lastMail().text).toContain('Cancellation reason: Project deadline moved');
  });

  it('rejecting needs a reason, releases the days and includes the reason in the email', async () => {
    const res = await submit(senior, { startDate: '2027-09-13', endDate: '2027-09-13' }).expect(201);
    const before = await annual(senior);
    await supervisor.post(`/api/leave-requests/${res.body.request.id}/reject`).send({}).expect(400);
    mail.outbox.length = 0;
    await supervisor.post(`/api/leave-requests/${res.body.request.id}/reject`).send({ reason: 'Team offsite that day' }).expect(200);
    const after = await annual(senior);
    expect(after.reservedDays).toBe(before.reservedDays - 1);
    expect(after.availableDays).toBe(before.availableDays + 1);
    expect(lastMail().subject).toBe('Your Annual Leave was rejected');
    expect(lastMail().text).toContain('Rejection reason: Team offsite that day');
    expect(lastMail().html).not.toContain('<script');
  });

  it('employee cancelling a pending request emails the supervisor', async () => {
    const res = await submit(senior, { startDate: '2027-09-14', endDate: '2027-09-14' }).expect(201);
    mail.outbox.length = 0;
    await senior.post(`/api/leave-requests/${res.body.request.id}/cancel`).send({ reason: 'Plans changed' }).expect(200);
    expect(lastMail()).toMatchObject({ to: 'supervisor@dottif.local', subject: 'Suda Senior cancelled their Annual Leave' });
  });

  it('Shift Change Leave: approval uses the credit hours; supervisor cancel restores them', async () => {
    const claim = await senior.post('/api/shift-change-requests').send({ workDate: daysAgo(12), hours: 8 }).expect(201);
    expect(lastMail().subject).toBe('New Shift Change claim from Suda Senior');
    await supervisor.post(`/api/shift-change-requests/${claim.body.request.id}/approve`).expect(200);
    expect(lastMail().text).toContain('Shift Change Credit valid until');

    const leave = await submit(senior, { leaveTypeId: types.SHIFT_CHANGE, startDate: '2027-09-20', endDate: '2027-09-20' }).expect(201);
    await supervisor.post(`/api/leave-requests/${leave.body.request.id}/approve`).expect(200);
    let credits = (await senior.get('/api/shift-credits/me').expect(200)).body;
    expect(credits.availableHours).toBe(0);
    expect(credits.credits[0]).toMatchObject({ status: 'USED', usedHours: 8 });

    await supervisor.post(`/api/leave-requests/${leave.body.request.id}/supervisor-cancel`).send({ reason: 'Needed on site' }).expect(200);
    credits = (await senior.get('/api/shift-credits/me').expect(200)).body;
    expect(credits.availableHours).toBe(8);
    expect(credits.credits[0].status).toBe('AVAILABLE');
  });

  it('a credit that expired while reserved is still used when approved, and not restored after', async () => {
    const leave = await submit(senior, { leaveTypeId: types.SHIFT_CHANGE, startDate: '2027-09-21', endDate: '2027-09-21', startPortion: 'MORNING' }).expect(201);
    const creditId = leave.body.request.creditUsages[0].creditId;
    await prisma.shiftCredit.update({ where: { id: creditId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await supervisor.post(`/api/leave-requests/${leave.body.request.id}/approve`).expect(200);
    let c = (await senior.get('/api/shift-credits/me').expect(200)).body.credits.find((x: { id: number }) => x.id === creditId);
    expect(c.usedHours).toBe(4);
    await supervisor.post(`/api/leave-requests/${leave.body.request.id}/supervisor-cancel`).send({ reason: 'Not needed' }).expect(200);
    c = (await senior.get('/api/shift-credits/me').expect(200)).body.credits.find((x: { id: number }) => x.id === creditId);
    expect(c).toMatchObject({ status: 'EXPIRED', availableHours: 0, usedHours: 0 });
  });

  it('supervisors see team member summaries; employees cannot use approval endpoints', async () => {
    const me = (await senior.get('/api/auth/me').expect(200)).body.user;
    const s = await supervisor.get(`/api/team/${me.id}/summary`).expect(200);
    expect(s.body.balances.length).toBeGreaterThan(0);
    expect(s.body.credits).toHaveProperty('availableHours');
    await senior.get('/api/approvals/pending').expect(403);
    const other = (await admin.get('/api/users').expect(200)).body.users.find((u: { email: string }) => u.email === 'junior@dottif.local');
    await senior.get(`/api/team/${other.id}/summary`).expect(403);
  });
});

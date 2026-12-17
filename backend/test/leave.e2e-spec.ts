import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types.js';
import { createTestApp, loginAs } from './app-factory.js';

type Agent = Awaited<ReturnType<typeof loginAs>>;
type Balance = { id: number; leaveType: { code: string }; allocatedDays: number; reservedDays: number; usedDays: number; availableDays: number };

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

describe('Leave requests and balances (e2e)', () => {
  let app: INestApplication<App>;
  let junior: Agent;
  let senior: Agent;
  let newhire: Agent;
  let supervisor: Agent;
  let admin: Agent;
  let types: Record<string, number>;

  const balance = async (agent: Agent, code: string, year = 2027): Promise<Balance> => {
    const res = await agent.get(`/api/leave-balances/me?year=${year}`).expect(200);
    return res.body.balances.find((b: Balance) => b.leaveType.code === code);
  };

  const submit = (agent: Agent, fields: Record<string, string | number>, file?: { buf: Buffer; name: string }) => {
    const req = agent.post('/api/leave-requests');
    for (const [k, v] of Object.entries(fields)) req.field(k, String(v));
    if (file) req.attach('file', file.buf, file.name);
    return req;
  };

  beforeAll(async () => {
    app = await createTestApp();
    [junior, senior, newhire, supervisor, admin] = await Promise.all([
      loginAs(app, 'junior@dottif.local'),
      loginAs(app, 'senior@dottif.local'),
      loginAs(app, 'newhire@dottif.local'),
      loginAs(app, 'supervisor@dottif.local'),
      loginAs(app, 'admin@dottif.local'),
    ]);
    const res = await junior.get('/api/leave-types').expect(200);
    types = Object.fromEntries(res.body.leaveTypes.map((t: { code: string; id: number }) => [t.code, t.id]));
  });

  afterAll(async () => {
    await app.close();
  });

  it('allocates yearly balances by service length and caps', async () => {
    expect((await balance(junior, 'ANNUAL')).allocatedDays).toBe(6); // under 3 years
    expect((await balance(senior, 'ANNUAL')).allocatedDays).toBe(8); // over 3 years
    expect((await balance(newhire, 'ANNUAL', 2026)).allocatedDays).toBe(3); // joined July 2026
    expect((await balance(junior, 'BUSINESS')).allocatedDays).toBe(6);
    expect((await balance(junior, 'MEDICAL')).allocatedDays).toBe(30);
  });

  it('previews working days without saving', async () => {
    const res = await junior
      .post('/api/leave-requests/preview')
      .send({ leaveTypeId: types.ANNUAL, startDate: '2027-03-01', endDate: '2027-03-08' })
      .expect(200);
    expect(res.body.totalDays).toBe(6); // Mon 1 to Mon 8 March, weekend skipped
    expect(res.body.years).toEqual([{ year: 2027, days: 6, available: 6, enough: true }]);
  });

  it('submitting reserves the days; overlapping or over-balance requests are refused', async () => {
    const res = await submit(junior, { leaveTypeId: types.ANNUAL, startDate: '2027-03-01', endDate: '2027-03-03' }).expect(201);
    expect(res.body.request).toMatchObject({ status: 'PENDING', totalDays: 3, yearSplits: [{ year: 2027, days: 3 }] });
    expect(await balance(junior, 'ANNUAL')).toMatchObject({ reservedDays: 3, availableDays: 3 });

    const overlap = await submit(junior, { leaveTypeId: types.ANNUAL, startDate: '2027-03-03', endDate: '2027-03-04' }).expect(400);
    expect(overlap.body.message).toContain('already have a request');

    const tooMany = await submit(junior, { leaveTypeId: types.ANNUAL, startDate: '2027-04-05', endDate: '2027-04-09' }).expect(400);
    expect(tooMany.body.message).toContain('Not enough Annual Leave for 2027: 5 day(s) requested, 3 available');
    expect((await balance(junior, 'ANNUAL')).reservedDays).toBe(3);
  });

  it('allows a morning and an afternoon on the same day, but not two mornings', async () => {
    await submit(junior, { leaveTypeId: types.ANNUAL, startDate: '2027-05-03', endDate: '2027-05-03', startPortion: 'MORNING' }).expect(201);
    await submit(junior, { leaveTypeId: types.ANNUAL, startDate: '2027-05-03', endDate: '2027-05-03', startPortion: 'AFTERNOON' }).expect(201);
    await submit(junior, { leaveTypeId: types.ANNUAL, startDate: '2027-05-03', endDate: '2027-05-03', startPortion: 'MORNING' }).expect(400);
    expect((await balance(junior, 'ANNUAL')).reservedDays).toBe(4);
  });

  it('Business Leave needs a reason', async () => {
    const res = await submit(senior, { leaveTypeId: types.BUSINESS, startDate: '2027-02-01', endDate: '2027-02-01' }).expect(400);
    expect(res.body.message).toContain('reason is required');
    await submit(senior, { leaveTypeId: types.BUSINESS, startDate: '2027-02-01', endDate: '2027-02-01', reason: 'Bank visit' }).expect(201);
  });

  it('Medical Leave of 3 days or more needs a PNG, JPEG or PDF document', async () => {
    const fields = { leaveTypeId: types.MEDICAL, startDate: '2027-06-07', endDate: '2027-06-09', reason: 'Flu' }; // 3 days (Mon-Wed)
    const missing = await submit(senior, fields).expect(400);
    expect(missing.body.message).toContain('needs a supporting document');
    const wrongType = await submit(senior, fields, { buf: Buffer.from('hello'), name: 'note.pdf' }).expect(400);
    expect(wrongType.body.message).toContain('PNG, JPEG or PDF');

    const ok = await submit(senior, fields, { buf: PDF, name: 'medical cert.pdf' }).expect(201);
    const { id, attachments } = ok.body.request;
    expect(attachments[0]).toMatchObject({ originalName: 'medical cert.pdf', mimeType: 'application/pdf' });

    const url = `/api/leave-requests/${id}/attachments/${attachments[0].id}`;
    const own = await senior.get(url).expect(200);
    expect(own.headers['content-type']).toContain('application/pdf');
    await supervisor.get(url).expect(200); // assigned supervisor
    await junior.get(url).expect(403); // another employee
    await admin.get(url).expect(200);

    // Fewer than 3 days: optional, PNG accepted
    await submit(senior, { leaveTypeId: types.MEDICAL, startDate: '2027-06-14', endDate: '2027-06-14' }, { buf: PNG, name: 'x.png' }).expect(201);
    await submit(senior, { leaveTypeId: types.MEDICAL, startDate: '2027-06-15', endDate: '2027-06-16', reason: 'Cold' }).expect(201); // 2 days, no file
  });

  it('Annual Leave takes no attachment; Shift Change Leave waits for Stage 4', async () => {
    await submit(senior, { leaveTypeId: types.ANNUAL, startDate: '2027-07-05', endDate: '2027-07-05' }, { buf: PDF, name: 'a.pdf' }).expect(400);
    const sc = await submit(senior, { leaveTypeId: types.SHIFT_CHANGE, startDate: '2027-07-05', endDate: '2027-07-05' }).expect(400);
    expect(sc.body.message).toContain('Shift Change');
  });

  it('employees cancel only their own pending requests, and the days come back', async () => {
    const res = await submit(senior, { leaveTypeId: types.ANNUAL, startDate: '2027-08-02', endDate: '2027-08-03' }).expect(201);
    const id = res.body.request.id;
    expect((await balance(senior, 'ANNUAL')).reservedDays).toBe(2);

    await junior.post(`/api/leave-requests/${id}/cancel`).send({}).expect(403);
    const cancelled = await senior.post(`/api/leave-requests/${id}/cancel`).send({ reason: 'Plans changed' }).expect(200);
    expect(cancelled.body.request).toMatchObject({ status: 'CANCELLED', cancelReason: 'Plans changed' });
    expect((await balance(senior, 'ANNUAL')).reservedDays).toBe(0);
    await senior.post(`/api/leave-requests/${id}/cancel`).send({}).expect(400);

    // the same dates can be requested again
    await submit(senior, { leaveTypeId: types.ANNUAL, startDate: '2027-08-02', endDate: '2027-08-03' }).expect(201);
  });

  it('a request across 1 January is charged to each year', async () => {
    const res = await submit(newhire, { leaveTypeId: types.ANNUAL, startDate: '2026-12-30', endDate: '2027-01-04' }).expect(201);
    expect(res.body.request.yearSplits).toEqual([
      { year: 2026, days: 2 },
      { year: 2027, days: 2 },
    ]);
    expect((await balance(newhire, 'ANNUAL', 2026)).reservedDays).toBe(2);
    expect((await balance(newhire, 'ANNUAL', 2027)).reservedDays).toBe(2);
  });

  it('refuses leave before the employment start date', async () => {
    const res = await submit(newhire, { leaveTypeId: types.MEDICAL, startDate: '2026-07-01', endDate: '2026-07-01' }).expect(400);
    expect(res.body.message).toContain('employment start date');
  });

  it('lists my requests and limits who can open one', async () => {
    const mine = await senior.get('/api/leave-requests/mine').expect(200);
    expect(mine.body.requests.length).toBeGreaterThan(0);
    expect(mine.body.requests.every((r: { userId: number }) => r.userId === mine.body.requests[0].userId)).toBe(true);
    const id = mine.body.requests[0].id;
    await junior.get(`/api/leave-requests/${id}`).expect(403);
    await supervisor.get(`/api/leave-requests/${id}`).expect(200);
    const pending = await senior.get('/api/leave-requests/mine?status=CANCELLED').expect(200);
    expect(pending.body.requests.every((r: { status: string }) => r.status === 'CANCELLED')).toBe(true);
  });

  it('public holidays are not counted; only admins maintain them', async () => {
    await junior.post('/api/holidays').send({ date: '2027-03-15', name: 'Test Day' }).expect(403);
    const created = await admin.post('/api/holidays').send({ date: '2027-03-15', name: 'Test Day' }).expect(201);
    await admin.post('/api/holidays').send({ date: '2027-03-15', name: 'Again' }).expect(409);
    const res = await senior
      .post('/api/leave-requests/preview')
      .send({ leaveTypeId: types.ANNUAL, startDate: '2027-03-15', endDate: '2027-03-19' })
      .expect(400); // starts on the holiday
    expect(res.body.message).toContain('public holiday');
    const ok = await senior
      .post('/api/leave-requests/preview')
      .send({ leaveTypeId: types.ANNUAL, startDate: '2027-03-12', endDate: '2027-03-19' })
      .expect(200);
    expect(ok.body.totalDays).toBe(5); // Fri 12, (Mon 15 holiday), Tue-Fri 16-19
    const list = await junior.get('/api/holidays?year=2027').expect(200);
    expect(list.body.holidays).toEqual([{ id: created.body.holiday.id, date: '2027-03-15', name: 'Test Day' }]);
    await admin.delete(`/api/holidays/${created.body.holiday.id}`).expect(204);
    await admin.delete(`/api/holidays/${created.body.holiday.id}`).expect(404);
  });

  it('admins adjust balances with a reason and cannot go below reserved + used', async () => {
    const b = await balance(junior, 'ANNUAL');
    await junior.post(`/api/leave-balances/${b.id}/adjust`).send({ days: 1, reason: 'x' }).expect(403);
    await admin.post(`/api/leave-balances/${b.id}/adjust`).send({ days: 2 }).expect(400); // no reason
    const res = await admin.post(`/api/leave-balances/${b.id}/adjust`).send({ days: 2, reason: 'Carry-over approved by HR' }).expect(200);
    expect(res.body.balance).toMatchObject({ allocatedDays: 8, availableDays: 4 });
    await admin.post(`/api/leave-balances/${b.id}/adjust`).send({ days: -5, reason: 'Too much' }).expect(400);
    const ledger = await admin.get(`/api/leave-balances/${b.id}/transactions`).expect(200);
    expect(ledger.body.transactions.map((t: { type: string }) => t.type)).toEqual(
      expect.arrayContaining(['ALLOCATE', 'RESERVE', 'ADJUST']),
    );
  });

  it('yearly allocation never allocates twice', async () => {
    await admin.post('/api/leave-balances/allocate').send({ year: 2028 }).expect(200);
    const again = await admin.post('/api/leave-balances/allocate').send({ year: 2028 }).expect(200);
    expect(again.body.created).toBe(0);
    const overview = await admin.get('/api/leave-balances?year=2028').expect(200);
    const s = overview.body.employees.find((e: { firstName: string }) => e.firstName === 'Suda');
    expect(s.balances.map((b: Balance) => b.leaveType.code)).toEqual(['ANNUAL', 'BUSINESS', 'MEDICAL']);
    await junior.get('/api/leave-balances?year=2028').expect(403);
  });
});
